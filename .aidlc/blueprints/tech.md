# Tech

## Summary
TypeScript (Next.js 16 single service) / PostgreSQL 17 + Prisma 7 / OpenRouter API (free tier LLM) / GitHub OAuth. Layered monolith, REST + SSE streaming. Docker Compose 2 containers.

> **Changed 2025-08-25**:
> - LLM provider: Amazon Bedrock → OpenRouter free tier (`decisions-requirements.md` § Add-on A1–A5)
> - Auth: AWS Cognito → NextAuth Credentials → **GitHub OAuth + database session** (`decisions-design.md` § Add-on B1–B8)
> - Architecture: แยก NestJS + FastAPI → **single Next.js service** (D3-2)
> - Redis ถูกตัดออก — rate limit เป็น in-memory (D3-11)

## Stack

| Layer | Technology | Notes |
|-------|-----------|-------|
| **Languages** | TypeScript 5.9.2 | Python ถูกตัดออก — ไม่แยก AI service ตาม D3-2 |
| **Runtime** | Node.js 24 LTS (`node:24-alpine`) | `openai` require `>=22`, `prisma` require `>=24` |
| **Frontend** | React 19.2.8 + Next.js 16.3.2 (App Router) + Tailwind 4.3.3 | |
| **Backend** | Next.js Route Handlers + Server Actions | service เดียว ไม่แยก NestJS |
| **State** | TanStack Query 5.102.3 (server) + Zustand 5.0.15 (client) | |
| **Validation** | Zod 4.4.3 | share schema client/server |
| **Build System** | npm | single package ไม่มี workspace |
| **Testing** | Vitest 4.1.11 + fast-check 4.9.0 + Playwright + MSW | |

## Architecture

- **Pattern**: Layered monolith ใน Next.js app เดียว — Route Handler → Service → Repository → Prisma/Provider (D3-2)
- **API Style**: REST + Server-Sent Events สำหรับ chat streaming (D3-3)
- **Communication**: Frontend ↔ Backend (REST + SSE streaming) ↔ OpenRouter API (HTTPS, OpenAI-compatible)
- **API key boundary**: `OPENROUTER_API_KEY` อยู่ฝั่ง backend เท่านั้น — client ไม่เคยเห็น key

## Infrastructure

| Component | Technology | Notes |
|-----------|-----------|-------|
| Cloud Provider | ไม่มี — local Docker Compose (D3-16) | cloud target pending |
| Compute | Docker Compose 2 containers: app + postgres | `node:24-alpine` |
| Database | PostgreSQL 17 (`postgres:17-alpine`) + Prisma 7.9.1 | Primary OLTP; generator pinned `prisma-client-js` |
| Cache | **ไม่มี** — Redis ตัดออกตาม D3-11 | rate limit เป็น in-memory (single instance) |
| **LLM** | **OpenRouter API (free tier)** | `minimax/minimax-m3:free` (default), `z-ai/glm-5.2:free` (code), `thinkingmachines/inkling:free` (Q&A) |
| **Auth** | **NextAuth.js (Auth.js) + Credentials** | Self-hosted, Argon2 hashing, RBAC 3 roles, no external IdP |
| Guardrail (optional) | `nvidia/nemotron-3.5-content-safety:free` | Second-pass sensitive data detection |
| IaC | Pending D3 decisions | ตัดออกจาก workshop MVP |
| Secrets | Environment variables (`.env`, gitignored) | `OPENROUTER_API_KEY` backend-only, ห้าม `NEXT_PUBLIC_*` |
| Observability | Pending D3 decisions | Structured logging ขั้นต่ำ |

## Patterns & Conventions

| หัวข้อ | ค่า |
|---|---|
| Architecture pattern | Layered: Route Handler → Service → Repository → Prisma/Provider |
| Data access | Repository pattern; `userId` เป็น parameter แรกของทุก method ที่แตะข้อมูลผู้ใช้ (บังคับ data isolation ให้เห็นชัดตอน review) |
| API response format | Success: `{ data, meta? }` · Error: `{ error: { code, message, details, requestId } }` |
| Error handling | Typed error classes → `toHttpError()` แปลงเป็น response ตาม api-spec; SSE ใช้ `error` event หลังเปิด stream แล้ว |
| Authentication | NextAuth GitHub OAuth + database session (cookie HttpOnly/Secure/SameSite) |
| Authorization | RBAC 3 roles default-deny, 2 ชั้น: middleware (route) + service guard (ownership) |
| Validation | Zod schemas ใน `src/lib/**/schemas.ts` — share ระหว่าง client/server ผ่าน path alias `@/` |
| Logging | pino structured JSON + `requestId` (ULID) + redact config; audit แยกลงตาราง PostgreSQL |
| Secret boundary | `import 'server-only'` ที่ `providers/openrouter/client.ts` — build พังถ้ามีใคร import จาก client |
| Naming | camelCase (var/fn) · PascalCase (class/component/type) · UPPER_SNAKE (const) · `_` นำหน้า private · kebab-case ไฟล์ทั่วไป · PascalCase.tsx ไฟล์ component |
| Version pinning | exact version ทุก dependency (ไม่ใช้ `^` หรือ `~`) |
| Branch strategy | Pending — ยังไม่ตัดสินใน D3 |

## Environment Configuration
- **Config approach**: Environment variables via `.env` (gitignored)
- **Environments**: dev (workshop), staging/production pending
- **Secrets management**: env vars only, backend-side. Required: `OPENROUTER_API_KEY`, `DATABASE_URL`, `NEXTAUTH_SECRET`
- **ห้าม**: hardcode secrets, commit `.env`, ใช้ prefix `NEXT_PUBLIC_*` / `VITE_*` กับ secret ใดๆ
- **Post-workshop**: revoke/rotate `OPENROUTER_API_KEY` ที่ openrouter.ai/keys

## CI/CD Pipeline
- **Tool**: Pending D3 decisions (GitHub Actions likely)
- **Stages**: lint → test → build → secret scan
- **Deploy target**: Pending D3 decisions

## Dependency Management
- **Lockfile**: `package-lock.json`
- **Version strategy**: exact pinning ทุก dependency (ไม่ใช้ `^` หรือ `~`)
- **Monorepo tooling**: ไม่มี — single package (D3-1)
- **Version map**: ดู `decisions-design.md § Version Map` (resolved จาก npm registry 2025-08-25)

## Known Technical Debt / Risks
- `@next-auth/prisma-adapter@1.0.7` (2023) ยังไม่ verify กับ Prisma 7.9.1 — smoke test เป็น task แรกของ implementation
- TypeScript pinned ที่ 5.9.2 ไม่ใช่ 7.0.2 เพราะ ecosystem ยังตามไม่ทัน
- `postgres:17-alpine`, Playwright, MSW, pino-pretty ยังไม่ resolve version
- In-memory rate limiter หายเมื่อ container restart — ต้องย้ายไป Redis เมื่อ scale หลาย instance
