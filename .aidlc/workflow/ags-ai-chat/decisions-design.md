# Design Decisions

## Context Summary
- **Project**: AGS AI Developer Assistant — Enterprise LLM Gateway & Web Chat
- **Type**: Greenfield, scope: new (comprehensive mode)
- **Stack**: TypeScript (Next.js 14 + NestJS) / PostgreSQL + Redis / OpenRouter API (free tier)
- **Stories**: 15 stories across 5 areas (Auth, Chat, Model Routing, Config, Security)
- **Entities**: Users, Conversations, Messages, Models
- **Integrations**: OpenRouter API (free tier), NextAuth.js (self-hosted auth)
- **Team**: Medium (4–8 developers)
- **Scale**: workshop tier — 5-10 concurrent, P95 ≤ 15s, best-effort uptime
- **Constraint**: MVP ≤ 3 เดือน, zero LLM cost, API key backend-only
- **Known limitations**: data residency ไม่รับประกัน, free tier rate limits, partial no-training guarantee

> **Note**: D3 ชุดนี้ regenerate ใหม่หลังเปลี่ยน stack จาก Bedrock/Cognito → OpenRouter/NextAuth คำถามเกี่ยวกับ AWS-specific components ถูกตัดออก และเพิ่มคำถามเรื่อง rate limiting / streaming / model routing

---

## Decision Questions

### D3-1: Repository Strategy
**Question**: โครงสร้าง repository สำหรับโปรเจกต์นี้?
- 1) Monorepo — frontend + backend + shared types ใน repo เดียว
- 2) Single Next.js app — ใช้ API routes เป็น backend (ไม่แยก service) **(chosen — resolved from validation)**
- 3) Multi-repo — แยก frontend/backend
- 4) Other (please specify): _______

**Answer**: 2 — single repo, single package (แก้จาก 1 ตาม validation: monorepo ขัดกับ D3-2 single service). Zod schemas share ผ่าน path alias `@/lib/schemas` ไม่ต้องมี workspace package

---

### D3-2: Backend Architecture
**Question**: จะแยก backend service หรือใช้ Next.js API routes?
- 1) Next.js API routes + Server Actions — service เดียว, deploy ง่าย, เหมาะกับ workshop scale **(Recommended)**
- 2) แยก NestJS backend — ตาม tech.md เดิม, scale แยกได้, แต่ซับซ้อนกว่า
- 3) Next.js frontend + Hono/Express backend เบา ๆ
- 4) Other (please specify): _______

**Answer**: 11

---

### D3-3: Streaming Transport
**Question**: วิธี stream response จาก OpenRouter ไปยัง browser (US-003)?
- 1) Server-Sent Events (SSE) ผ่าน Next.js Route Handler — ตรงตาม requirement, ง่าย, รองรับ reconnect **(Recommended)**
- 2) WebSocket — bidirectional แต่เกินความจำเป็น
- 3) Polling — ง่ายสุด แต่ UX แย่
- 4) Other (please specify): _______

**Answer**: 11

---

### D3-4: OpenRouter Client
**Question**: วิธีเรียก OpenRouter API?
- 1) OpenAI SDK (`openai` npm) ชี้ baseURL ไป OpenRouter — OpenRouter เป็น OpenAI-compatible, ได้ typing + streaming ฟรี **(Recommended)**
- 2) Vercel AI SDK (`ai` + `@openrouter/ai-sdk-provider`) — streaming helpers ครบ, ผูกกับ React hooks
- 3) `fetch` ตรง — ควบคุมเต็มที่ ไม่มี dependency เพิ่ม
- 4) Other (please specify): _______

**Answer**: 11

---

### D3-5: Validation Library
**Question**: library สำหรับ validate input?
- 1) Zod — share schema ระหว่าง frontend/backend, infer types ได้ **(Recommended)**
- 2) Valibot — เบากว่า Zod, API คล้ายกัน
- 3) class-validator (ถ้าเลือก NestJS ใน D3-2)
- 4) Other (please specify): _______

**Answer**: 11

---

### D3-6: Database ORM & Migration
**Question**: ORM และ migration tool สำหรับ PostgreSQL?
- 1) Prisma + Prisma Migrate — type-safe, มี NextAuth adapter พร้อมใช้, DX ดี **(Recommended)**
- 2) Drizzle ORM + drizzle-kit — เบา, SQL-like, มี NextAuth adapter
- 3) Kysely — type-safe query builder, ไม่มี migration engine ในตัว
- 4) Other (please specify): _______

**Answer**: 11

---

### D3-7: State Management (Frontend)
**Question**: จัดการ state ใน Next.js frontend?
- 1) TanStack Query (server state) + Zustand (client state) **(Recommended)**
- 2) React Server Components + Server Actions + useState เท่านั้น — น้อย dependency
- 3) Redux Toolkit + RTK Query
- 4) Other (please specify): _______

**Answer**: 1

---

### D3-8: Password Hashing
**Question**: algorithm สำหรับ hash password (US-001)?
- 1) Argon2id (`@node-rs/argon2`) — OWASP recommendation ปัจจุบัน, ต้าน GPU attack ดีกว่า **(Recommended)**
- 2) bcrypt (`bcryptjs`) — ใช้กันแพร่หลาย, มี ecosystem ใหญ่
- 3) scrypt (Node built-in `crypto.scrypt`) — ไม่ต้องติดตั้ง dependency
- 4) Other (please specify): _______

**Answer**: 1

---

### D3-9: Session Strategy
**Question**: NextAuth.js session strategy?
- 1) Database session — revoke ได้ทันที, รองรับ US-002 (role change มีผลเร็ว) **(Recommended)**
- 2) JWT session — ไม่แตะ DB ทุก request แต่ revoke ยาก
- 3) JWT + short expiry + refresh — สมดุล แต่ซับซ้อนกว่า
- 4) Other (please specify): _______

**Answer**: 1

---

### D3-10: Authorization Enforcement
**Question**: บังคับ RBAC ที่ชั้นไหน (US-002, US-011)?
- 1) Middleware (route-level) + service-layer guard (resource ownership) — defense in depth **(Recommended)**
- 2) Middleware เท่านั้น — ง่าย แต่ ownership check หลุดได้
- 3) Service layer เท่านั้น — ครบแต่ต้องจำใส่ทุก handler
- 4) Other (please specify): _______

**Answer**: 1

---

### D3-11: Rate Limiting Strategy
**Question**: จำกัด request เพื่อไม่ให้ชน OpenRouter free tier limit (US-008, NFR)?
- 1) Per-user token bucket ใน Redis + global concurrency cap ก่อนเรียก OpenRouter **(Recommended)**
- 2) Per-user counter ใน PostgreSQL — ไม่ต้องเพิ่ม Redis
- 3) In-memory limiter — ง่ายสุด แต่พังเมื่อมีหลาย instance
- 4) ไม่มี rate limiting — พึ่ง 429 จาก OpenRouter แล้ว fallback
- 5) Other (please specify): _______

**Answer**: 3 — in-memory limiter (single-instance Docker Desktop deployment, Redis ตัดออก)

---

### D3-12: Sensitive Data Detection Approach
**Question**: วิธี implement server-side detection (US-012)?
- 1) Regex ruleset (API keys, tokens, private keys, Thai national ID, phone) เขียนเองใน service layer **(Recommended)**
- 2) Regex + guardrail model `nemotron-3.5-content-safety:free` เป็น second pass — แม่นกว่า แต่เพิ่ม latency + ใช้ quota
- 3) ใช้ library ที่มีอยู่ (เช่น `secretlint` patterns)
- 4) Other (please specify): _______

**Answer**: 1

---

### D3-13: Secret Scanning in CI
**Question**: ป้องกัน secret หลุดเข้า repo?
- 1) Pre-commit hook (gitleaks หรือ secretlint) + CI check **(Recommended)**
- 2) CI check เท่านั้น
- 3) ไม่มี — พึ่ง code review
- 4) Other (please specify): _______

**Answer**: 1

---

### D3-14: Testing Framework
**Question**: framework สำหรับ testing?
- 1) Vitest (unit + integration) + Playwright (E2E เฉพาะ flow หลัก) **(Recommended)**
- 2) Vitest เท่านั้น — ไม่มี E2E ใน MVP
- 3) Jest + Playwright
- 4) Other (please specify): _______

**Answer**: 1

---

### D3-15: Correctness & Property-Based Testing
**Question**: จะ verify correctness properties ที่สำคัญอย่างไร?
- 1) Integration tests สำหรับ critical invariants (data isolation US-011, RBAC US-002, model allowlist US-010) + property-based tests (`fast-check`) สำหรับ sensitive data detection patterns US-012 **(Recommended)**
- 2) Integration tests เท่านั้น
- 3) Property-based testing ครอบคลุมทุก domain logic
- 4) Manual verification สำหรับ MVP
- 5) Other (please specify): _______

**Answer**: 1

---

### D3-16: Deployment Target
**Question**: deploy ที่ไหน?
- 1) Docker Compose (local/self-hosted) — ควบคุมเต็มที่, ไม่มีค่าใช้จ่าย, เหมาะ workshop **(Recommended)**
- 2) Vercel (frontend) + Neon/Supabase (PostgreSQL free tier) — deploy เร็ว มี free tier
- 3) Single VPS + Docker
- 4) ไม่ deploy — local dev เท่านั้น
- 5) Other (please specify): _______

**Answer**: 1 — Docker Compose บน Docker Desktop (Windows), 2 containers: app + postgres

---

### D3-17: Observability Strategy
**Question**: ระดับ observability ที่ระบบต้องการ?
- 1) Minimal — structured logging (pino) + health endpoint **(Recommended for workshop scale)**
- 2) Standard — logging + metrics + health + readiness
- 3) Full — logging + metrics + distributed tracing + alerting + dashboards
- 4) None
- 5) Other (please specify): _______

**Answer**: 1

---

### D3-18: Error Tracking
**Question**: จัดการ capture และ report runtime errors อย่างไร?
- 1) Log-based only — errors ใน structured logs พร้อม correlation ID **(Recommended for workshop scale)**
- 2) Dedicated error tracking — Sentry free tier
- 3) None
- 4) Other (please specify): _______

**Answer**: 1

---

### D3-19: Health & Lifecycle Management
**Question**: lifecycle management ที่ service ต้องการ?
- 1) Basic health endpoint (`/api/health`) — ตรวจ DB connectivity **(Recommended for workshop scale)**
- 2) Health + readiness + graceful shutdown
- 3) Health + readiness + graceful shutdown + startup probe + drain delay
- 4) Other (please specify): _______

**Answer**: 1 — ตรวจ PostgreSQL เท่านั้น (Redis ถูกตัดออกตาม D3-11)

---

### D3-20: Audit Log Storage
**Question**: เก็บ audit log ที่ไหน (US-013, retention ≥ 90 วัน)?
- 1) ตาราง `audit_logs` ใน PostgreSQL + index บน (userId, createdAt) + scheduled purge เมื่อเกิน 90 วัน **(Recommended)**
- 2) Append-only file + log rotation
- 3) แยก database/schema สำหรับ audit
- 4) Other (please specify): _______

**Answer**: 1

---

## Decisions Summary
<!-- Machine-readable compact summary. Downstream phases: read ONLY this section. -->
- D3-1 Repository: Single repo, single package (no workspace tooling) — shared Zod schemas via path alias
- D3-2 Backend Architecture: Next.js API routes + Server Actions (single service)
- D3-3 Streaming Transport: Server-Sent Events via Next.js Route Handler
- D3-4 OpenRouter Client: OpenAI SDK (`openai` npm) with baseURL pointed at OpenRouter
- D3-5 Validation: Zod (shared schemas frontend/backend)
- D3-6 ORM & Migration: Prisma + Prisma Migrate
- D3-7 Frontend State: TanStack Query (server state) + Zustand (client state)
- D3-8 Password Hashing: **N/A — ตัดออก** (GitHub OAuth, ระบบไม่เก็บ password)
- D3-9 Session Strategy: Database session (NextAuth Prisma adapter) — ใช้ได้เพราะเปลี่ยนเป็น OAuth
- D3-10 Authorization: Middleware (route-level) + service-layer ownership guard
- D3-21 Auth Provider: **GitHub OAuth** via NextAuth GitHub provider + `@next-auth/prisma-adapter` (แทน Credentials — ดู Add-on)
- D3-11 Rate Limiting: In-memory token bucket (single-instance deployment, no Redis)
- D3-12 Sensitive Data Detection: Regex ruleset in service layer, server-side
- D3-13 Secret Scanning: Pre-commit hook (gitleaks) + CI check
- D3-14 Testing: Vitest (unit + integration) + Playwright (E2E core flows)
- D3-15 Correctness: Integration tests for invariants + property-based tests (fast-check) for detection patterns
- D3-16 Deployment: Docker Compose on Docker Desktop (Windows) — 2 containers: app + postgres
- D3-17 Observability: Minimal — structured logging (pino) + health endpoint
- D3-18 Error Tracking: Log-based with correlation ID
- D3-19 Lifecycle: Basic health endpoint (`/api/health`) checking PostgreSQL
- D3-20 Audit Storage: `audit_logs` table in PostgreSQL, indexed on (userId, createdAt), scheduled purge at 90 days

---

**Instructions**: กรอกคำตอบด้านบนแล้วตอบ "done" หรือพิมพ์ "use recommendations" เพื่อใช้ตัวเลือกที่แนะนำทั้งหมด

---

## Validation Notes (2025-08-25)

### Conflicts resolved

| Severity | Conflict | Resolution |
|---|---|---|
| 🟡 Medium | D3-1 "Monorepo" ขัดกับ D3-2 "single Next.js app" — package เดียวไม่ใช่ monorepo และไม่มี monorepo tool ตอบไว้ | D3-1 เปลี่ยนเป็น **single repo, single package**. Zod schemas share ผ่าน path alias ไม่ต้องมี workspace |

### Accepted design notes (ไม่ต้องแก้ decision)

| Item | รายละเอียด | เหตุผลที่ยอมรับ |
|---|---|---|
| In-memory rate limit state | Counter หายเมื่อ container restart | ยอมรับใน workshop scale (single instance). ต้องย้ายไป Redis เมื่อ scale เป็น multi-instance — บันทึกใน design เป็น known limitation |
| Encryption at rest ไม่มีใน local | Local Docker PostgreSQL ไม่เปิด encryption at rest | US-014 ระบุขอบเขตไว้ที่ staging/production แล้ว. Local dev ใช้ seed data เท่านั้น สอดคล้อง PDPA policy ที่ห้ามใส่ข้อมูลจริง |

### Rules ที่ตรวจแล้วผ่าน

Prisma+PostgreSQL compatibility · API keys in client-side code (backend-only, compliant) · Public API rate limiting · JWT refresh strategy (N/A — database session) · HA without redundancy (target = best effort) · MVP with enterprise observability (minimal chosen) · Small team with complex architecture (single service) · Operations rules (minimal observability + log-based tracking + basic health = consistent)

---

## Add-on — Auth Provider Change to GitHub OAuth (2025-08-25)

### เหตุผล

ตอน version resolution พบ 🔴 conflict: NextAuth v4 **Credentials provider ใช้กับ database session ไม่ได้** — [เอกสารทางการ](https://next-auth.js.org/providers/credentials) ระบุว่าผู้ใช้ที่ auth ด้วย Credentials จะไม่ถูก persist ลง database และรองรับเฉพาะ JWT session เท่านั้น จึงขัดกับ D3-9

ผู้ใช้เลือกแนวทาง **D — GitHub OAuth + database session** (แทนแนวทาง A ที่จะเปลี่ยนไปใช้ JWT)

### การเปลี่ยนแปลง

| # | หัวข้อ | เดิม | ใหม่ |
|---|--------|------|------|
| B1 | Auth provider | NextAuth Credentials (email/password) | **NextAuth GitHub OAuth provider** |
| B2 | D3-8 Password hashing | Argon2id (`@node-rs/argon2`) | **ตัดออก** — ไม่มี password ในระบบ |
| B3 | D3-9 Session | Database session (ขัดกับ Credentials) | **Database session** — ใช้ได้แล้วกับ OAuth |
| B4 | Prisma adapter | ไม่ต้องใช้ | **ต้องใช้** `@next-auth/prisma-adapter` |
| B5 | DB tables | User + app tables | **+ Account, Session, VerificationToken** (adapter บังคับ) |
| B6 | Session revocation | ≤30 นาที (JWT maxAge) | **ทันที** — ลบ row ใน Session table |
| B7 | Env vars | — | **+ `GITHUB_ID`, `GITHUB_SECRET`** |
| B8 | Pre-run setup | ไม่มี | **ต้อง register GitHub OAuth App** + callback `http://localhost:3000/api/auth/callback/github` |

### ข้อดีที่ได้

- ไม่เก็บ password เลย → ตัด attack surface (ไม่มี hash, ไม่มี lockout logic, ไม่มี password reset)
- Revoke session ได้ทันที ตรงตาม D3-9
- Developer ของ AGS มีบัญชี GitHub อยู่แล้ว (requirements ระบุว่า source code อยู่ใน GitHub organization)

### ข้อแลกเปลี่ยนที่ยอมรับ

| Trade-off | รายละเอียด |
|---|---|
| ต้องต่อ internet | รัน offline ไม่ได้ ต้องเข้าถึง GitHub ได้ |
| Setup ก่อนรัน | ต้อง register OAuth App ก่อน `docker compose up` |
| Bootstrap admin ยุ่งกว่า | ต้องรู้ GitHub email ล่วงหน้าเพื่อ seed role Admin (ไม่ใช่ seed user/password) |
| พึ่ง external service | ขัดกับเหตุผลเดิมของ A6 — data residency ของ auth อยู่ที่ GitHub |

### ⚠️ Risk ที่ต้อง verify ตอน implement

**`@next-auth/prisma-adapter@1.0.7` (เผยแพร่ 2023) กับ Prisma 7.9.1**

- peer dependency ระบุ `@prisma/client >=2.26.0 || >=3` → ช่วงนี้ครอบคลุม 7 ในทางเทคนิค
- `@prisma/client@7.9.1` ยัง export entry `.` → `./default.js` ตามเดิม และ adapter เรียกเฉพาะ delegate CRUD (`user.create`, `account.findUnique`, `session.delete` ฯลฯ) ซึ่งเป็น stable API
- **แต่ยังไม่ได้ทดสอบรันจริง** — Prisma 7 มี generator ใหม่ (`@prisma/client-generator-ts`) ที่เปลี่ยน output path ได้

**Mitigation**:
1. ใช้ generator เดิม (`provider = "prisma-client-js"`) ใน `schema.prisma` เพื่อให้ import path `@prisma/client` คงเดิม
2. ตั้งเป็น task แรกของ implementation: smoke test adapter (สร้าง user + session ผ่าน OAuth flow) ก่อนทำ feature อื่น
3. **Fallback ถ้าไม่ผ่าน**: เขียน custom adapter (interface มีแค่ ~12 method) หรือย้ายไป Auth.js v5 + `@auth/prisma-adapter`

### Production migration path (บันทึกไว้)

สำหรับ deploy จริงใน AGS: เปลี่ยนจาก GitHub OAuth → **OIDC ของ GitLab self-hosted** (อยู่ใน network องค์กร) ซึ่งแก้ประเด็น data residency ของ auth ได้ด้วย โดยโครงสร้าง adapter/session ไม่ต้องเปลี่ยน — แค่สลับ provider config

---

## Version Map (resolved 2025-08-25 from npm registry)

| Package | Version | หมายเหตุ |
|---------|---------|---------|
| node | 24 LTS (`node:24-alpine`) | `openai` require `>=22`, `prisma` require `^20.19 \|\| ^22.12 \|\| >=24` |
| next | 16.3.2 | engines node `>=20.9.0` |
| react / react-dom | 19.2.8 | |
| typescript | 5.9.2 | ⚠️ latest = 7.0.2 แต่ ecosystem ยังตามไม่ทัน (pino pin `~5.9.2`, Prisma peer `>=5.4.0`) → ใช้ 5.9 line ตามกฎ prefer-previous-stable |
| prisma / @prisma/client | 7.9.1 | engines node `^20.19 \|\| ^22.12 \|\| >=24` |
| next-auth | 4.24.15 | peer next `^12.2.5 \|\| ^13 \|\| ^14 \|\| ^15 \|\| ^16` → รองรับ Next 16 |
| @next-auth/prisma-adapter | 1.0.7 | ⚠️ ดู Risk ด้านบน |
| zod | 4.4.3 | |
| openai | 7.5.0 | engines node `>=22.0.0` — ใช้เป็น OpenRouter client (OpenAI-compatible) |
| @tanstack/react-query | 5.102.3 | peer react `^18 \|\| ^19` |
| zustand | 5.0.15 | |
| pino | 10.3.1 | |
| vitest | 4.1.11 | engines node `^20 \|\| ^22 \|\| >=24` |
| fast-check | 4.9.0 | |
| tailwindcss | 4.3.3 | |
| postgres (docker image) | `postgres:17-alpine` | ⚠️ unverified — ยืนยันตอน implement |

**Source**: npm registry `/{package}/latest` endpoints, ดึงเมื่อ 2025-08-25

**ตัดออกจาก version map**: `@node-rs/argon2` (ไม่ใช้แล้วตาม B2)
