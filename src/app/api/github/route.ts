/**
 * GET /api/github?action=repos&q=search — search public repos
 * GET /api/github?action=contents&repo=owner/repo&path=src — browse files
 * GET /api/github?action=file&repo=owner/repo&path=src/index.ts — get file content
 * GET /api/github?action=url&url=https://github.com/... — parse URL and get content
 *
 * Public repos only — no additional OAuth scope needed
 * File size limit: MAX_ATTACHMENT_BYTES (1MB default)
 */

import { requireSession } from "@/lib/auth/session";
import { normalizeError, errorResponse, AppError } from "@/lib/errors";

const MAX_FILE_BYTES = parseInt(process.env.MAX_ATTACHMENT_BYTES || "1048576"); // 1MB
const GITHUB_API = "https://api.github.com";

async function githubFetch(path: string) {
  const res = await fetch(`${GITHUB_API}${path}`, {
    headers: {
      "Accept": "application/vnd.github.v3+json",
      "User-Agent": "AGS-AI-Chat",
    },
    next: { revalidate: 60 }, // cache 60s
  });
  if (!res.ok) {
    const body = await res.text();
    throw new AppError("UPSTREAM_ERROR", `GitHub API error: ${res.status} ${body.slice(0, 100)}`);
  }
  return res.json();
}

function parseGitHubUrl(url: string): { owner: string; repo: string; path: string; ref: string } | null {
  // Supports:
  // https://github.com/owner/repo
  // https://github.com/owner/repo/blob/main/src/file.ts
  // https://github.com/owner/repo/tree/main/src/folder
  try {
    const u = new URL(url);
    if (u.hostname !== "github.com") return null;
    const parts = u.pathname.split("/").filter(Boolean);
    if (parts.length < 2) return null;

    const owner = parts[0];
    const repo = parts[1];
    let path = "";
    let ref = "main";

    // /blob/branch/path or /tree/branch/path
    if (parts.length > 3 && (parts[2] === "blob" || parts[2] === "tree")) {
      ref = parts[3];
      path = parts.slice(4).join("/");
    }

    return { owner, repo, path, ref };
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  try {
    await requireSession();

    const url = new URL(request.url);
    const action = url.searchParams.get("action");

    switch (action) {
      case "repos": {
        const q = url.searchParams.get("q") || "";
        if (!q || q.length < 2) {
          return Response.json([]);
        }
        // Search public repos
        const data = await githubFetch(`/search/repositories?q=${encodeURIComponent(q)}&sort=stars&per_page=10`);
        return Response.json(
          data.items?.map((r: any) => ({
            fullName: r.full_name,
            description: r.description,
            stars: r.stargazers_count,
            language: r.language,
            isPrivate: r.private,
          })) || []
        );
      }

      case "contents": {
        const repo = url.searchParams.get("repo");
        const path = url.searchParams.get("path") || "";
        const ref = url.searchParams.get("ref") || "main";
        if (!repo) throw new AppError("VALIDATION_ERROR", "repo parameter required");

        const data = await githubFetch(`/repos/${repo}/contents/${path}?ref=${ref}`);

        if (Array.isArray(data)) {
          // Directory listing
          return Response.json(
            data.map((item: any) => ({
              name: item.name,
              path: item.path,
              type: item.type, // "file" | "dir"
              size: item.size,
            })).sort((a: any, b: any) => {
              // Dirs first, then files
              if (a.type !== b.type) return a.type === "dir" ? -1 : 1;
              return a.name.localeCompare(b.name);
            })
          );
        }

        // Single file
        return Response.json({
          name: data.name,
          path: data.path,
          type: "file",
          size: data.size,
          content: data.encoding === "base64" ? Buffer.from(data.content, "base64").toString("utf-8") : data.content,
        });
      }

      case "file": {
        const repo = url.searchParams.get("repo");
        const path = url.searchParams.get("path");
        const ref = url.searchParams.get("ref") || "main";
        if (!repo || !path) throw new AppError("VALIDATION_ERROR", "repo and path required");

        const data = await githubFetch(`/repos/${repo}/contents/${path}?ref=${ref}`);

        if (data.size > MAX_FILE_BYTES) {
          throw new AppError("VALIDATION_ERROR", `File too large (${Math.round(data.size / 1024)}KB > ${Math.round(MAX_FILE_BYTES / 1024)}KB limit)`);
        }

        const content = data.encoding === "base64"
          ? Buffer.from(data.content, "base64").toString("utf-8")
          : data.content;

        return Response.json({
          name: data.name,
          path: data.path,
          size: data.size,
          content,
          repo,
          ref,
        });
      }

      case "url": {
        const githubUrl = url.searchParams.get("url");
        if (!githubUrl) throw new AppError("VALIDATION_ERROR", "url parameter required");

        const parsed = parseGitHubUrl(githubUrl);
        if (!parsed) throw new AppError("VALIDATION_ERROR", "Invalid GitHub URL");

        const repoPath = `${parsed.owner}/${parsed.repo}`;
        const data = await githubFetch(`/repos/${repoPath}/contents/${parsed.path}?ref=${parsed.ref}`);

        if (Array.isArray(data)) {
          // It's a directory — return listing
          return Response.json({
            type: "directory",
            repo: repoPath,
            path: parsed.path,
            ref: parsed.ref,
            items: data.map((item: any) => ({
              name: item.name,
              path: item.path,
              type: item.type,
              size: item.size,
            })),
          });
        }

        // Single file
        if (data.size > MAX_FILE_BYTES) {
          throw new AppError("VALIDATION_ERROR", `File too large (${Math.round(data.size / 1024)}KB)`);
        }

        const content = data.encoding === "base64"
          ? Buffer.from(data.content, "base64").toString("utf-8")
          : data.content;

        return Response.json({
          type: "file",
          name: data.name,
          path: data.path,
          size: data.size,
          content,
          repo: repoPath,
          ref: parsed.ref,
        });
      }

      default:
        throw new AppError("VALIDATION_ERROR", "Invalid action. Use: repos, contents, file, url");
    }
  } catch (err) {
    return errorResponse(normalizeError(err));
  }
}
