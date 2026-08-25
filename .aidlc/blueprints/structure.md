# Structure

## Summary
Single repo, single package (ไม่มี workspace tooling). Next.js App Router เป็น service เดียว — UI + API routes + service layer อยู่ใน `src/`. Deploy ด้วย Docker Compose 2 containers (app + postgres).

## Repository
- **Type**: Single repo, single package (D3-1 — แก้จาก monorepo ตาม validation เพราะ D3-2 เลือก single service)
- **Root**: AGS AI Developer Assistant — Enterprise LLM Gateway & Web Chat
- **Shared types**: Zod schemas ใน `src/lib/**/schemas.ts` เข้าถึงด้วย path alias `@/` ทั้ง client และ server

## Key Directories

| Directory | Purpose | Key contents |
|-----------|---------|-------------|
| `src/app/` | Next.js App Router | pages, layouts, `api/` route handlers |
| `src/app/api/` | Backend endpoints | 17 route handlers รวม `chat/route.ts` (SSE) |
| `src/lib/config/` | Environment validation | `env.ts` — Zod + fail-fast (C14) |
| `src/lib/auth/` | Authentication & authorization | NextAuth options, callbacks, guards (C1, C2) |
| `src/lib/providers/openrouter/` | LLM provider client | `client.ts` มี `import 'server-only'` — API key boundary (C6) |
| `src/lib/services/` | Business logic | chat, conversation, model-router, model-config, rate-limit, sensitive-data, system-prompt, audit (C3–C11) |
| `src/components/` | React components | `chat/`, `admin/`, `policy/`, `ui/` (C12, C13, C16) |
| `src/hooks/` | React hooks | TanStack Query wrappers, SSE consumer |
| `src/stores/` | Client state | Zustand — draft, streaming buffer, selected model |
| `src/middleware.ts` | Route-level RBAC | C2 ชั้น 1 |
| `prisma/` | Schema & migrations | `schema.prisma` (generator pinned `prisma-client-js`), `migrations/`, `seed.ts` |
| `docker/` | Container scripts | `entrypoint.sh` — wait-for-db → migrate → seed → start |
| `tests/` | Test suites | `unit/`, `integration/`, `properties/`, `e2e/`, `setup/` |

## Key Files

| File | Purpose | Notes |
|------|---------|-------|
| `docker-compose.yml` | Local stack | 2 services, healthcheck + `depends_on: service_healthy` |
| `Dockerfile` | Multi-stage build | deps → builder → runner + `dev` target |
| `docker/entrypoint.sh` | Startup sequence | ต้องเป็น LF (บังคับด้วย `.gitattributes`) |
| `.env.example` | Env template | placeholder ปลอดภัยเท่านั้น ไม่มีค่าจริง |
| `.gitattributes` | Line endings | บังคับ LF สำหรับ `*.sh`, `Dockerfile` (Windows guard) |
| `.gitleaks.toml` | Secret scanning | OpenRouter key, GitHub token, connection string patterns |
| `prisma/schema.prisma` | Data model | 9 models, generator pinned เพื่อ adapter compat |
| `src/lib/db.ts` | Prisma singleton | ป้องกันสร้าง pool ใหม่ทุก request |
| `tsconfig.json` | TS config | `paths: { "@/*": ["./src/*"] }` |

## Entry Points

| Entry point | Type | Description |
|-------------|------|-------------|
| `src/app/(chat)/page.tsx` | Web page | หน้า chat หลัก — port 3000 |
| `src/app/(admin)/admin/*` | Web pages | Admin panel (users, models, prompts, audit) |
| `src/app/api/chat/route.ts` | SSE endpoint | streaming chat — จุดที่ traffic หนักสุด |
| `src/app/api/auth/[...nextauth]/route.ts` | Auth handler | GitHub OAuth flow |
| `src/app/api/health/route.ts` | Health check | Docker healthcheck target |
| `docker/entrypoint.sh` | Container entry | migrate + seed + start |
| `prisma/seed.ts` | CLI | ModelConfig + SystemPrompt + bootstrap admin |

## Module Dependencies

```
src/app/**  (UI + route handlers)
    │
    ▼
src/middleware.ts ──▶ src/lib/auth/guards.ts
    │
    ▼
src/lib/services/**  (business logic)
    │                      │
    ▼                      ▼
src/lib/**/repository.ts   src/lib/providers/openrouter/**
    │                      │
    ▼                      ▼
src/lib/db.ts          OpenRouter API
    │
    ▼
PostgreSQL
```

**Dependency rules** (บังคับด้วย ESLint `no-restricted-imports` + `server-only`)
- Route handler ห้ามมี business logic — เรียก service เท่านั้น
- Service ห้าม import จาก `app/`
- Repository เป็นชั้นเดียวที่ import `db.ts`
- `providers/openrouter/client.ts` ห้ามถูก import จาก client component
- Component ห้าม import service ตรง — ผ่าน hook/API เท่านั้น

## Data Flow

```
Browser ──POST /api/chat──▶ middleware (session + role)
                                 │
                                 ▼
                          ChatOrchestrator
                                 │
        ┌────────────────────────┼────────────────────────┐
        ▼                        ▼                        ▼
  SensitiveScanner         RateLimiter              ModelRouter
        │                        │                        │
        └────────────────────────┼────────────────────────┘
                                 ▼
                          OpenRouterClient ──HTTPS──▶ OpenRouter
                                 │
                                 ▼ SSE chunks
                          ConversationService ──▶ Prisma ──▶ PostgreSQL
                                 │
                                 ▼
                          AuditLogger (finally — ทุกเส้นทาง)
```

## Test Organization

| Location | Types | Run command |
|----------|-------|-------------|
| `tests/unit/` | service logic, components | `npm run test:unit` |
| `tests/integration/` | 14 invariants (I1–I14) กับ DB จริง | `npm run test:integration` |
| `tests/properties/` | 9 PBT properties (P1–P9) | `npm run test:properties` |
| `tests/e2e/` | 4 critical flows | `npm run test:e2e` |
| `tests/setup/` | factories, session mocks, MSW handlers | — |

**Coverage target**: 80% บน `src/lib/services/**` และ `src/lib/auth/**`

## Build & Deploy

| หัวข้อ | ค่า |
|---|---|
| Build output | `.next/` (standalone mode สำหรับ production target) |
| Container | `node:24-alpine`, multi-stage (deps → builder → runner + dev target) |
| Deploy target | Docker Compose บน Docker Desktop (workshop) — cloud target pending |
| Startup | entrypoint: `prisma migrate deploy` → `prisma db seed` → start |
| Healthcheck | `GET /api/health` — interval 15s, `start_period` 40s เผื่อ migrate |
