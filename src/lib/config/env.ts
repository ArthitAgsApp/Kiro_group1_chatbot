/**
 * C14 — ConfigValidator
 * Zod schema สำหรับ environment variables
 * fail-fast: exit(1) พร้อมชื่อ variable ที่ขาด แต่ห้ามพิมพ์ค่า (US-014, invariant I14)
 */

import { z } from "zod";

const envSchema = z.object({
  // --- Database ---
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),

  // --- NextAuth ---
  NEXTAUTH_URL: z.string().url("NEXTAUTH_URL must be a valid URL"),
  NEXTAUTH_SECRET: z.string().min(16, "NEXTAUTH_SECRET must be at least 16 characters"),

  // --- GitHub OAuth ---
  GITHUB_ID: z.string().min(1, "GITHUB_ID is required"),
  GITHUB_SECRET: z.string().min(1, "GITHUB_SECRET is required"),

  // --- OpenRouter ---
  // บังคับว่า key ต้องไม่ถูกตั้งเป็น NEXT_PUBLIC_ (invariant I13)
  OPENROUTER_API_KEY: z.string().min(1, "OPENROUTER_API_KEY is required"),

  // --- App ---
  APP_URL: z.string().url().default("http://localhost:3000"),
  BOOTSTRAP_ADMIN_EMAIL: z.string().email().optional(),

  // --- Optional with defaults ---
  LOG_LEVEL: z.enum(["trace", "debug", "info", "warn", "error", "fatal"]).default("info"),
  RATE_LIMIT_PER_USER: z.coerce.number().int().positive().default(20),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(300_000),
  MAX_CONCURRENT_LLM_CALLS: z.coerce.number().int().positive().default(5),
  MAX_ATTACHMENT_BYTES: z.coerce.number().int().positive().default(1_048_576),
  AUDIT_RETENTION_DAYS: z.coerce.number().int().positive().default(90),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
});

export type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | null = null;

/**
 * Validate and return environment variables.
 * Exits process with code 1 if validation fails.
 * Caches result after first call.
 */
export function getEnv(): Env {
  if (cachedEnv) return cachedEnv;

  // Guard: OPENROUTER_API_KEY must not be exposed to client
  if (process.env.NEXT_PUBLIC_OPENROUTER_API_KEY) {
    console.error(
      "[ConfigValidator] FATAL: OPENROUTER_API_KEY must NOT use NEXT_PUBLIC_ prefix. " +
      "This would expose the key to the browser."
    );
    process.exit(1);
  }

  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const missing = result.error.issues.map((issue) => {
      // เฉพาะชื่อ field — ห้ามพิมพ์ค่า (I14)
      const path = issue.path.join(".");
      return `  - ${path}: ${issue.message}`;
    });

    console.error(
      `[ConfigValidator] FATAL: Environment validation failed:\n${missing.join("\n")}\n\n` +
      "Check .env.example for required variables."
    );
    process.exit(1);
  }

  cachedEnv = result.data;
  return cachedEnv;
}
