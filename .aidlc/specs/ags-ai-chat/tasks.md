# Implementation Tasks — ags-ai-chat

## Summary

| | |
|---|---|
| **Total tasks** | 96 (90 บังคับ + 6 optional) |
| **Phases** | 19 |
| **Execution waves** | 7 (sequential — ไม่มี parallel wave ตาม D4-8) |
| **Strategy** | Layer-by-layer สำหรับ core chat · feature-paired สำหรับ admin (ดู Add-on T1) |
| **Testing approach** | Test-after (D4-2) — unit + integration + PBT บังคับ, E2E optional |
| **Granularity** | Single-concern (D4-7) |
| **Milestone แรกที่ระบบทำงานจริง** | Task 8.8 = #44 / 96 (46%) |
| **Derived from** | `design.md` + `design/*.md` (10 ไฟล์), `requirements.md` (US-001…US-015), `decisions-tasks.md` (D4-1…D4-10 + Add-on T1) |
| **Revision** | v2 — เรียบเรียงลำดับความสำคัญใหม่ (ดู § Revision History) |

---

## Overview

### Strategy rationale

ลำดับ wave มาจาก workspace policy `hands-on-project` § Task Execution Order: Setup → Core FE + mock `.json` → FE + backend จริง → ส่วนที่เหลือ → test/verify → deploy

**Core chat ใช้ layer-by-layer** — Wave 2 ทำ UI บน mock ทั้งหมดก่อน แล้ว Wave 3–4 ต่อ backend จริง ตาม policy ข้อ 2 → ข้อ 3 ตรงตัว เหตุผลที่ไม่ใช้ vertical slice: slice ต้องแตะ backend ตั้งแต่ task แรก ซึ่งขัดกับข้อบังคับ "FE + mock ก่อน backend จริง"

**Admin ใช้ feature-paired (UI + API คู่กัน)** — admin จัดอยู่ใน policy ข้อ 4 "step อื่น ๆ" ไม่ใช่ข้อ 2/3 "core features" จึงไม่ต้องผ่านขั้น mock-ก่อน เหตุผลที่เปลี่ยน: ถ้าสร้าง admin UI 6 หน้าไว้ใน Wave 2 ตามแบบเดิม หน้าเหล่านั้นจะรอ 31 task โดยไม่ถูก validate เลย การจับคู่ UI กับ API ทำให้แต่ละกลุ่มตรวจได้จบในตัว (ดู Add-on T1)

### จุดที่ต้องระวังของกลยุทธ์นี้

Task **4.1** เป็นสัญญาที่ Wave 3–4 ต้อง implement ตาม — data-access module ต้องมี signature เดียวกับ service จริง (`listConversations(userId, page)` ไม่ใช่ `getMockData()`) ถ้าทำผิดจุดนี้ Wave 3 จะกลายเป็นการเขียน UI ใหม่แทนการสลับ data source (D4-4)

### Checkbox legend

- `- [ ] N. Phase` — เฟส
- `  - [ ] N.M Task` — task (ติ๊กเมื่อเสร็จ)
- `**Deps**` — task ที่ต้องเสร็จก่อน · `**Ref**` — ที่มาใน design

---

## Task Phases

### Wave 1 — Setup

- [ ] 1. Repository & Toolchain

  - [ ] 1.1 Git repository + ignore rules
    - **Deps**: — | **Ref**: `design/implementation.md` — Directory structure
    - `git init -b main` ที่ root ของโปรเจกต์
    - `.gitignore`: `.env`, `.env.local`, `node_modules`, `.next`, `coverage`, `playwright-report`, `test-results`
    - `.gitattributes`: บังคับ LF สำหรับ `*.sh`, `Dockerfile`, `*.yml` (กัน CRLF ทำ `entrypoint.sh` พังบน Windows)
    - commit แรก (conventional commit format ตาม `git-commit-standards`)

  - [ ] 1.2 Scaffold Next.js project + pin dependencies
    - **Deps**: 1.1 | **Ref**: `design/implementation.md` — Technology Stack
    - `create-next-app` (App Router, TypeScript, Tailwind) แล้วปรับให้ตรงโครง directory ในดีไซน์
    - ติดตั้ง dependency ตาม version map แบบ **exact pin** (ไม่ใช้ `^` / `~`) ตาม security policy
    - prod: `next@16.3.2` `react@19.2.8` `react-dom@19.2.8` `next-auth@4.24.15` `@next-auth/prisma-adapter@1.0.7` `@prisma/client@7.9.1` `openai@7.5.0` `zod@4.4.3` `@tanstack/react-query@5.102.3` `zustand@5.0.15` `pino@10.3.1` `tailwindcss@4.3.3`
    - dev: `typescript@5.9.2` `prisma@7.9.1` `vitest@4.1.11` `fast-check@4.9.0`
    - ยืนยัน `npm run build` ผ่านบน scaffold เปล่า

  - [ ] 1.3 TypeScript path alias + ESLint module boundaries
    - **Deps**: 1.2 | **Ref**: `design/implementation.md` — Module boundaries
    - `tsconfig.json`: `paths: { "@/*": ["./src/*"] }`
    - ESLint `no-restricted-imports` บังคับ 3 กฎ: service ห้าม import จาก `app/`, repository เป็นชั้นเดียวที่ import `db.ts`, component ห้าม import service ตรง
    - ยืนยันว่ากฎ fire จริงด้วยการเขียน import ผิดชั่วคราวแล้วดู error

  - [ ] 1.4 Secret hygiene — `.env.example` + gitleaks + pre-commit hook
    - **Deps**: 1.1 | **Ref**: `design/implementation.md` — Environment variables, Secret Scanning · D4 validation C2
    - `.env.example` ครบ 17 variable พร้อม placeholder ปลอดภัย (ห้ามมีค่าจริง)
    - `.gitleaks.toml` ครอบ: `sk-or-v1-` (OpenRouter), `ghp_` / `github_pat_` (GitHub), generic high-entropy, PostgreSQL connection string ที่มี password
    - pre-commit hook รัน gitleaks — **บังคับ** เพราะโปรเจกต์นี้มี OpenRouter key จริง และต้องกันตั้งแต่ commit แรกไม่ใช่ตอน CI
    - ทดสอบ hook: เขียน key ปลอมรูปแบบ `sk-or-v1-` ลงไฟล์ → commit ต้องถูกบล็อก

  - [ ] 1.5 Dockerfile + entrypoint
    - **Deps**: 1.2 | **Ref**: `design/implementation.md` — Docker Compose, Entrypoint sequence
    - multi-stage: `deps` → `builder` → `runner` + target `dev`
    - `docker/entrypoint.sh`: `prisma migrate deploy` → `prisma db seed` → start (LF line endings)

  - [ ] 1.6 Docker Compose — app + postgres
    - **Deps**: 1.5 | **Ref**: `design/implementation.md` — Docker Compose, Windows notes
    - 2 service ตาม compose spec ในดีไซน์
    - `postgres` healthcheck + `depends_on: service_healthy` (กัน app start ก่อน DB พร้อม)
    - named volume `node_modules` แยกจาก bind mount (bind mount ช้าบน Windows)
    - `WATCHPACK_POLLING=true` สำหรับ HMR
    - **ยืนยัน tag `postgres:17-alpine` ว่ามีจริง** (Risk #2 — สถานะปัจจุบัน unverified) ถ้าไม่มีให้ resolve tag ที่มีแล้วอัปเดต design + manifest
    - verify: `docker compose up` ขึ้นได้ทั้ง 2 container

  - [ ] 1.7 Resolve version ที่ยัง unverified
    - **Deps**: 1.2 | **Ref**: `decisions-design.md` § Version Map (Risk #2)
    - resolve + pin: `@playwright/test` (ที่เข้ากับ Next 16), `msw`, `pino-pretty`, `eslint`, `prettier`
    - อัปเดต `decisions-design.md` § Version Map และ manifest `versions.map`
    - ลบคำว่า `unverified` ออกจากรายการที่ยืนยันแล้ว

- [ ] 2. Database, OAuth & Adapter Verification

  - [ ] 2.1 Prisma schema — 9 entities
    - **Deps**: 1.2, 1.6 | **Ref**: `design/data-model.md` — Entities, ER Diagram
    - `generator client { provider = "prisma-client-js" }` — **pin generator เดิม** (mitigation Risk #1)
    - model: `User`, `Account`, `Session`, `VerificationToken` (4 ตัวหลังบังคับโดย NextAuth adapter), `Conversation`, `Message`, `ModelConfig`, `SystemPrompt`, `AuditLog`
    - index + unique constraint + cascade rule ตาม data-model (`Conversation` → `Message` cascade, `AuditLog.userId` = `SetNull`)

  - [ ] 2.2 Initial migration
    - **Deps**: 2.1 | **Ref**: `design/data-model.md` — Migration & Seed
    - `prisma migrate dev --name init` แล้ว commit ไฟล์ migration
    - ยืนยันว่า `migrate deploy` รันบน container ได้ (path ที่ entrypoint ใช้)

  - [ ] 2.3 Seed script
    - **Deps**: 2.2 | **Ref**: `design/data-model.md` — Migration & Seed
    - `prisma/seed.ts` — **idempotent (upsert เท่านั้น)** เพราะ entrypoint รันทุกครั้งที่ container start
    - seed `ModelConfig` จาก free model list, `SystemPrompt` เริ่มต้น, bootstrap admin จาก `BOOTSTRAP_ADMIN_EMAIL`
    - verify: รัน 2 ครั้งติดกันแล้วข้อมูลไม่ซ้ำ

  - [ ] 2.4 GitHub OAuth App + env wiring
    - **Deps**: 1.4 | **Ref**: `design/integration.md` — GitHub OAuth § Setup ที่ต้องทำก่อนรัน · US-001
    - register OAuth App: callback `http://localhost:3000/api/auth/callback/github`
    - กรอก `GITHUB_ID`, `GITHUB_SECRET`, `NEXTAUTH_SECRET` (`openssl rand -base64 32`), `OPENROUTER_API_KEY` ลง `.env` (อยู่ใน `.gitignore`)
    - เพิ่มขั้นตอนนี้ลง README + จด post-workshop cleanup (revoke key + ลบ OAuth App)
    - **ต้องเสร็จก่อน 2.5** — smoke test ต้อง login ด้วย GitHub จริง

  - [ ] 2.5 ⚠️ Smoke test — `@next-auth/prisma-adapter` × Prisma 7.9.1
    - **Deps**: 2.2, 2.4 | **Ref**: `design/implementation.md` — ⚠️ Risk: Prisma adapter compatibility (Risk #1) · D4-9
    - **task นี้ต้องผ่านก่อนทำ feature ใด ๆ** — adapter เผยแพร่ปี 2023 ระบุ peer `>=2.26.0 || >=3` ขณะที่เราใช้ 7.9.1 และยังไม่เคยรันจริง
    - ตั้ง NextAuth options ขั้นต่ำ (GitHub provider + PrismaAdapter + `session: { strategy: "database" }`)
    - login ด้วย GitHub จริง 1 ครั้ง → ยืนยันว่ามี row ครบใน `User`, `Account`, `Session`
    - signOut → `Session` row ถูกลบ
    - **ถ้าไม่ผ่าน**: หยุดและแจ้งผู้ใช้ พร้อมเลือก fallback — custom adapter (~12 method) หรือย้ายไป Auth.js v5 + `@auth/prisma-adapter` (การย้ายกระทบ D3-21 ต้องขออนุมัติ)
    - บันทึกผลลง `decisions-design.md` § Validation Notes ไม่ว่าผ่านหรือไม่

### Wave 2 — Core Chat UI + mock

- [ ] 3. Design System Foundation

  - [ ] 3.1 Project design system steering
    - **Deps**: 1.1 | **Ref**: workspace policy `design-system-policies` § กระบวนการตัดสินใจด้านดีไซน์ · D4-3
    - สร้าง `.kiro/steering/design-system.md` — **บังคับก่อน implement UI**
    - บันทึก decision + เหตุผล: color palette + semantic color, background system (3 ระดับพื้นผิว), typography (ฟอนต์ OFL + scale), icon set (SVG `currentColor`), ปุ่ม/การ์ด, radius/shadow/motion/layout token, logo & icon sizing, page blueprint ต่อหน้า, responsive breakpoint
    - ข้อบังคับ: light mode เป็น default, ห้ามอิโมจิ, ฟอนต์/ไอคอนปลอดลิขสิทธิ์, WCAG 2.2 AA
    - **ต้องเสนอค่าแนะนำให้ผู้ใช้ยืนยันก่อน** — policy ห้ามตัดสินใจทิศทางแบรนด์เอง

  - [ ] 3.2 CSS token layer
    - **Deps**: 3.1 | **Ref**: `.kiro/steering/design-system.md` (จาก 3.1) · policy §2.1
    - `src/styles/globals.css` — `:root { --color-* --font-* --fs-* --fw-* --radius-* --shadow-* --ease-* --dur-* --space-* }`
    - เป็น **runtime source of truth** ของค่า token (steering เก็บ decision, `.css` เก็บค่า)
    - ผูก Tailwind 4 theme เข้ากับ CSS variable เพื่อให้ utility class อ้าง token เดียวกัน

  - [ ] 3.3 UI primitives
    - **Deps**: 3.2 | **Ref**: `design/components.md` — C12/C13 (`components/ui/`)
    - `src/components/ui/`: Button (primary/secondary/outline/ghost + hover/active/focus/disabled), Input, Textarea, Select, Dialog, Table, Badge, Skeleton
    - ทุกตัวอ้าง `var(--*)` เท่านั้น — **ห้าม hardcode hex/rgb**
    - accessibility: `focus-visible` ทุกตัว, ARIA role/label ที่จำเป็น, tap target ≥ 44px

  - [ ] 3.4 App shell — layout + navigation
    - **Deps**: 3.3 | **Ref**: `design/implementation.md` — `app/layout.tsx` · `design/components.md` — C12
    - root layout + Header + Sidebar + container (จัดกึ่งกลาง ไม่ชิดขอบ)
    - responsive: sidebar ยุบเป็น drawer บน mobile, ไม่มี horizontal scroll, รองรับ portrait/landscape
    - verify บน mobile / tablet / desktop ว่า layout ไม่แตก

- [ ] 4. Chat UI (mock data)

  - [ ] 4.1 Mock data + data-access module
    - **Deps**: 3.4 | **Ref**: D4-4 · `design/api-spec.md` — response schema
    - ไฟล์ `.json`: conversations, messages, models (+ users/prompts/audit สำหรับ Wave 5)
    - `src/lib/data-access/` — module ที่ signature **ตรงกับ** service จริงใน Wave 3–4 (`listConversations(userId, page)`, `getConversation(id, userId)`)
    - รูปร่างข้อมูลต้องตรง response schema ใน `api-spec.md` เพื่อให้สลับ data source ได้โดยไม่แก้ UI

  - [ ] 4.2 Conversation list (sidebar)
    - **Deps**: 4.1 | **Ref**: `design/components.md` — C12 · US-004
    - รายการ conversation + เลือก + ลบ (confirm dialog) + สร้างใหม่
    - แสดง title, เวลาล่าสุด, model ที่ใช้

  - [ ] 4.3 Message thread + MessageBubble
    - **Deps**: 4.1 | **Ref**: `design/components.md` — C12 · US-003
    - แยก user / assistant, แสดง model + token count, auto-scroll ไปข้อความล่าสุด

  - [ ] 4.4 Code block rendering
    - **Deps**: 4.3 | **Ref**: `design/components.md` — C12 · US-005
    - syntax highlight, ปุ่ม copy, แสดงชื่อภาษา, horizontal scroll ภายใน block เท่านั้น

  - [ ] 4.5 Composer + file attachment UI
    - **Deps**: 4.3 | **Ref**: `design/components.md` — C12 · US-006
    - textarea auto-resize, ส่งด้วย Enter (Shift+Enter = ขึ้นบรรทัด)
    - attach ไฟล์ + validate ขนาดฝั่ง client ตาม `MAX_ATTACHMENT_BYTES` (1MB) + แสดง/ลบไฟล์ที่แนบ
    - หมายเหตุ: validate ฝั่ง client เป็น UX เท่านั้น — การบังคับจริงอยู่ฝั่ง server (8.6)

  - [ ] 4.6 Model selector
    - **Deps**: 4.1 | **Ref**: `design/components.md` — C12 · US-007
    - dropdown เลือก model จาก mock list + ตัวเลือก "auto" (routing อัตโนมัติ)
    - แสดง context length + badge ว่าเป็น free model

  - [ ] 4.7 Streaming UI state (simulated)
    - **Deps**: 4.3, 4.5 | **Ref**: `design/components.md` — C12 · `design/api-spec.md` — SSE schema
    - Zustand store สำหรับ streaming state + จำลอง token stream จาก mock
    - typing indicator, ปุ่ม stop, ต่อ token เข้า bubble เดิม
    - interface ของ store ต้องรองรับ SSE event จริงใน 8.8 โดยไม่ต้องแก้ component

  - [ ] 4.8 Empty / loading / error states
    - **Deps**: 4.2, 4.3, 4.6 | **Ref**: policy `design-system-policies` § หลักการออกแบบและ UX
    - empty: ยังไม่มี conversation / ยังไม่มีข้อความ
    - loading: skeleton โทนแบรนด์ (ไม่ใช้ spinner ธรรมดา)
    - error: ข้อความเข้าใจง่าย + บอกวิธีแก้ + ปุ่ม retry (ห้ามโยนศัพท์เทคนิค/stack trace)

### Wave 3 — Chat Loop Backend

- [ ] 5. Server Foundation

  - [ ] 5.1 C14 ConfigValidator
    - **Deps**: 2.4 | **Ref**: `design/components.md` — C14 · `design/operations.md` — Startup validation · US-014
    - `src/lib/config/env.ts` — Zod schema ครอบ 17 variable (required / optional + default)
    - fail-fast: env ขาด → `exit(1)` พร้อม **ชื่อ** variable ที่ขาด แต่ **ห้ามพิมพ์ค่า** (invariant I14)
    - บังคับว่า `OPENROUTER_API_KEY` ห้ามมี prefix `NEXT_PUBLIC_`

  - [ ] 5.2 Logger
    - **Deps**: 5.1 | **Ref**: `design/operations.md` — Logging, pino redact config
    - `src/lib/logger.ts` — pino + `LOG_LEVEL` + redact path ตาม config ในดีไซน์
    - requestId (correlation ID) ต่อ request + ใส่ทุก log line
    - **ห้าม log**: prompt/response content, API key, session token, PII (PDPA + log-protection policy)

  - [ ] 5.3 Typed errors + HTTP mapping
    - **Deps**: 5.1 | **Ref**: `design/operations.md` — Error classification, Error boundary mapping · `design/api-spec.md` — Error codes
    - `src/lib/errors.ts` — error class + map เป็น HTTP status + error code ตาม api-spec
    - response ที่ส่งออกต้องไม่มีรายละเอียดภายใน (stack trace, SQL, ชื่อไฟล์)

  - [ ] 5.4 Prisma singleton
    - **Deps**: 2.2, 5.1 | **Ref**: `design/implementation.md` — `lib/db.ts`
    - singleton กัน connection รั่วตอน HMR ใน dev

  - [ ] 5.5 C2 AuthorizationGuard — service layer
    - **Deps**: 5.3, 5.4 | **Ref**: `design/components.md` — C2 · US-002, US-011
    - `lib/auth/guards.ts` — `requireRole()`, `requireOwnership()`, `requireActive()`
    - ownership guard เป็นด่านที่บังคับ data isolation จริง (invariant I1)
    - `isActive = false` → ปฏิเสธแม้ session ยังไม่หมดอายุ (invariant I5)

  - [ ] 5.6 C2 middleware — route-level RBAC
    - **Deps**: 5.5 | **Ref**: `design/components.md` — C2 · `design/api-spec.md` — route protection map
    - `src/middleware.ts` — ชั้นที่ 1 ของ defense in depth
    - map role → route ตาม api-spec (ADMIN / TECH_LEAD / DEVELOPER)
    - ยืนยันว่า guard ชั้น service (5.5) ยังทำงานแยกกัน ไม่พึ่ง middleware อย่างเดียว

- [ ] 6. Authentication (real)

  - [ ] 6.1 C1 AuthGateway — NextAuth options
    - **Deps**: 2.5, 5.1, 5.4 | **Ref**: `design/components.md` — C1 · `design/integration.md` — GitHub OAuth · US-001
    - `lib/auth/options.ts` — GitHub provider + PrismaAdapter + `session: { strategy: "database" }`
    - `callbacks.ts` — `signIn` (ตรวจ `isActive`), `session` (แนบ role + userId)
    - ต่อยอดจาก smoke test 2.5 ให้เป็น production-shape

  - [ ] 6.2 Auth route + session helper
    - **Deps**: 6.1 | **Ref**: `design/api-spec.md` — Authentication (4 endpoint)
    - `app/api/auth/[...nextauth]/route.ts`
    - `lib/auth/session.ts` — `auth()` helper สำหรับ server component / route handler
    - ครอบ: `/api/auth/signin`, `/api/auth/callback/github`, `/api/auth/signout`, `/api/auth/session`

  - [ ] 6.3 Wire login + session ให้ UI
    - **Deps**: 6.2, 3.4 | **Ref**: `design/components.md` — C1, C12 · US-001
    - `app/login/page.tsx` + ปุ่ม Sign in with GitHub
    - session provider + redirect เมื่อไม่มี session + แสดง user/role ใน Header
    - error state: OAuth ล้มเหลว, บัญชีถูกปิด (`isActive = false`)

- [ ] 7. Chat Guardrails

  > 3 task นี้เป็น prerequisite ตรงของ orchestrator (8.6) — ต้องมีก่อน chat loop ทำงาน ไม่ใช่เพิ่มทีหลัง เพราะการปล่อย chat loop ที่ไม่มี sensitive-data guard และไม่มี audit จะขัด requirement US-012 / US-013 ที่อยู่ใน scope

  - [ ] 7.1 C8 SensitiveDataScanner
    - **Deps**: 5.3 | **Ref**: `design/components.md` — C8 · `design/correctness.md` — P1–P4 · US-012
    - `patterns.ts` + `scanner.ts` — regex ruleset ฝั่ง server เท่านั้น
    - **คืนเฉพาะ category ห้ามคืนค่าที่ match** (property P1 — กันค่า secret รั่วออกทาง return value เชิงโครงสร้าง ไม่ใช่เชิงความตั้งใจ)
    - Thai national ID ต้องตรวจ checksum (P3)
    - deterministic ไม่ขึ้นกับความยาว input (P4)

  - [ ] 7.2 C7 RateLimiter
    - **Deps**: 5.1, 5.3 | **Ref**: `design/components.md` — C7 · `design/correctness.md` — P7 · D3-11
    - `token-bucket.ts` (per-user, in-memory) + `concurrency.ts` (global cap) + `config.ts`
    - อ่านค่าจาก `RATE_LIMIT_PER_USER`, `RATE_LIMIT_WINDOW_MS`, `MAX_CONCURRENT_LLM_CALLS`
    - ไม่อนุญาตเกินโควตาในหน้าต่างเวลา (P7) · เกินแล้วคืน 429 + `Retry-After`
    - จดข้อจำกัดไว้: in-memory หมายถึง state หายเมื่อ restart และไม่ shared ข้าม instance (ยอมรับได้เพราะ single instance ตาม D3-16)

  - [ ] 7.3 C11 AuditLogger
    - **Deps**: 5.4, 5.2 | **Ref**: `design/components.md` — C11 · `design/operations.md` — Audit Log Operations · US-013
    - `logger.ts` + `repository.ts` + `schemas.ts` เขียนลงตาราง `audit_logs`
    - บันทึก: actor, action, resource, ผลลัพธ์, model, token count, timestamp
    - **ห้ามบันทึกเนื้อหา prompt/response** (invariant I9)

- [ ] 8. Chat Pipeline + OpenRouter

  - [ ] 8.1 C6 OpenRouterClient — base
    - **Deps**: 5.1, 5.3 | **Ref**: `design/components.md` — C6 · `design/integration.md` — OpenRouter API · US-003, US-014
    - `providers/openrouter/client.ts` — `openai` SDK ตั้ง `baseURL` ไป OpenRouter
    - **บรรทัดแรกต้องเป็น `import 'server-only'`** — ถ้ามีใคร import จาก client component build จะพังทันที นี่คือกลไกที่บังคับว่า API key ไม่ถึง browser (invariant I13)
    - header `HTTP-Referer` (จาก `APP_URL`) + `X-Title`
    - `types.ts` + `errors.ts` (map error ของ OpenRouter เป็น typed error ของเรา)

  - [ ] 8.2 C6 streaming + model list
    - **Deps**: 8.1 | **Ref**: `design/integration.md` — Response handling, Error handling
    - `stream.ts` — อ่าน SSE chunk จาก OpenRouter, จัดการ `[DONE]`, chunk ที่ไม่สมบูรณ์, timeout
    - `models.ts` — ดึง `/models` + กรองเฉพาะ pricing = 0 (free tier)

  - [ ] 8.3 C5 ModelRouter
    - **Deps**: 8.2, 5.3 | **Ref**: `design/components.md` — C5 · `design/correctness.md` — P5, P6, P8 · US-008
    - `classifier.ts` — จำแนกประเภทคำถาม (code / general) เป็น **total function** ไม่ throw กับ input ใด ๆ (P8)
    - `router.ts` — คืน model ที่อยู่ใน allowlist เสมอ (P5) + fallback chain ไม่ซ้ำและไม่มี primary ปน (P6)
    - default `minimax/minimax-m3:free`, code → `z-ai/glm-5.2:free`

  - [ ] 8.4 C9 SystemPromptService
    - **Deps**: 5.4, 5.5 | **Ref**: `design/components.md` — C9 · US-009
    - `service.ts` + `repository.ts` + `schemas.ts`
    - บังคับเพดาน active ≤ 5 แบบทนต่อ concurrent request (invariant I6 — ต้องใช้ transaction/constraint ไม่ใช่ check-then-write)

  - [ ] 8.5 C3 message builder
    - **Deps**: 8.4 | **Ref**: `design/components.md` — C3 · `design/correctness.md` — P9
    - ประกอบ message array: system prompt → history → user message
    - **รักษาลำดับและกัน prompt injection ผ่าน role** — เนื้อหาจากผู้ใช้ต้องไม่กลายเป็น role `system` ได้ (P9)
    - ตัด history ตาม context window ของ model ที่เลือก

  - [ ] 8.6 C3 ChatOrchestrator
    - **Deps**: 8.3, 8.5, 7.1, 7.2, 7.3 | **Ref**: `design/components.md` — C3 · US-003, US-006, US-008, US-012
    - ลำดับ: rate limit → scan sensitive data → route model → build message → stream → persist → audit
    - scan พบ → **บล็อกก่อนส่งออก** พร้อมคืน category (ไม่คืนค่าที่พบ) + เขียน audit
    - validate attachment ขนาด ≤ `MAX_ATTACHMENT_BYTES` ฝั่ง server (US-006)
    - ทุกเส้นทาง (success / 429 / error / blocked) ต้องสร้าง audit row (invariant I10)

  - [ ] 8.7 SSE route — `POST /api/chat`
    - **Deps**: 8.6, 5.6, 6.2 | **Ref**: `design/api-spec.md` — `POST /api/chat` · `design/components.md` — C3 `sse.ts`
    - `sse.ts` — encode event ตาม schema ใน api-spec (`token`, `done`, `error`, `blocked`)
    - route handler บาง เรียก orchestrator เท่านั้น (< 40 บรรทัด ตาม module boundary)
    - จัดการ client disconnect → ยกเลิก upstream + ปล่อย concurrency slot

  - [ ] 8.8 Wire chat UI → SSE จริง + mock fallback flag
    - **Deps**: 8.7, 4.7, 6.3 | **Ref**: D4-5 · `design/components.md` — C12
    - `hooks/useChatStream.ts` ต่อ SSE จริง แทน simulated stream ใน 4.7
    - env flag สลับกลับไปใช้ mock ได้เมื่อ free tier ชน rate limit (D4-5)
    - จัดการ error: 429 (แสดงเวลารอ), model ไม่ว่าง (fallback), blocked (แสดง category ที่ตรวจพบ)
    - ✅ **Milestone**: ส่งข้อความ → AI ตอบ stream จริงได้ end-to-end

### Wave 4 — History + Core Verification

- [ ] 9. Conversation APIs

  - [ ] 9.1 C4 ConversationService + repository
    - **Deps**: 5.4, 5.5 | **Ref**: `design/components.md` — C4 · US-004, US-011
    - `service.ts` + `repository.ts` + `schemas.ts`
    - **ทุก query ต้อง scope ด้วย `userId`** ไม่ใช่กรองหลังดึง (invariant I1)
    - ลบ conversation → messages cascade (invariant I11)

  - [ ] 9.2 `GET` / `POST /api/conversations`
    - **Deps**: 9.1, 5.6 | **Ref**: `design/api-spec.md` — Conversations · US-004
    - list (pagination) + create · ownership guard ทุก request

  - [ ] 9.3 `GET` / `DELETE /api/conversations/{id}`
    - **Deps**: 9.1, 5.6 | **Ref**: `design/api-spec.md` — Conversations · US-004, US-011
    - get by id (พร้อม messages) + delete
    - ของคนอื่น → 403 (ไม่ใช่ 404 — ตาม error code ใน api-spec)

  - [ ] 9.4 Wire conversation UI → API จริง
    - **Deps**: 9.2, 9.3, 4.2 | **Ref**: `design/components.md` — C12
    - `hooks/useConversations.ts` (TanStack Query) แทน mock data-access
    - optimistic update ตอนลบ + invalidate หลัง chat จบ

- [ ] 10. Core Verification

  - [ ] 10.1 C15 HealthEndpoint
    - **Deps**: 5.4, 5.1 | **Ref**: `design/components.md` — C15 · `design/operations.md` — Health & Readiness
    - `GET /api/health` — liveness + readiness (ตรวจ PostgreSQL)
    - response schema ตาม operations.md · **ห้ามเปิดเผยรายละเอียดภายใน** (version, connection string)
    - ตรงกับ Docker healthcheck ใน compose (1.6)

  - [ ] 10.2 ลบ mock path ของ chat/conversation + verify core loop
    - **Deps**: 8.8, 9.4, 10.1 | **Ref**: D4-4 · policy `hands-on-project` § Definition of Done
    - ลบ mock `.json` + branch ของ conversation/message/chat (คง mock ของ admin ไว้ — ยังใช้ใน Wave 5)
    - **ยกเว้น** mock fallback flag ของ D4-5 ที่ตั้งใจเก็บไว้
    - `npm run build` + `npm run lint` ผ่านสะอาด
    - ✅ **verify core DoD**: `docker compose up` → login → ส่งข้อความ → เห็น stream → เห็นใน history → เปิดอ่านซ้ำได้ → ลบได้ · ไม่มี error ค้างใน console/terminal

### Wave 5 — Admin & Governance

- [ ] 11. Admin Shell & Model Configuration

  - [ ] 11.1 Admin layout + role-gated navigation
    - **Deps**: 3.4, 6.3 | **Ref**: `design/components.md` — C13 · US-002
    - `(admin)/admin/layout.tsx` + nav 4 หน้า
    - ซ่อน/แสดงเมนูตาม role จาก session จริง (ADMIN / TECH_LEAD / DEVELOPER)
    - หมายเหตุ: การซ่อนเมนูเป็น UX ไม่ใช่ security — การบังคับจริงคือ 5.5 + 5.6

  - [ ] 11.2 C10 ModelConfigService + repository
    - **Deps**: 5.4, 5.5, 8.2 | **Ref**: `design/components.md` — C10 · US-010
    - `service.ts` + `repository.ts` + `schemas.ts`
    - มี default model ได้ตัวเดียวแบบทนต่อ concurrent (invariant I7 — unique partial index หรือ transaction)
    - **enable model ที่ pricing ≠ 0 ไม่ได้** → 422 (invariant I8 — กันค่าใช้จ่ายเกิดขึ้นโดยไม่ตั้งใจ)

  - [ ] 11.3 `GET /api/models` · `PATCH /api/models/{modelId}`
    - **Deps**: 11.2, 5.6 | **Ref**: `design/api-spec.md` — Models · US-007, US-010
    - GET: ทุก role · PATCH: ADMIN เท่านั้น

  - [ ] 11.4 Models admin page
    - **Deps**: 11.1 | **Ref**: `design/components.md` — C13 · US-010
    - ตาราง model + enable/disable + ตั้ง default + แสดง pricing
    - สถานะแสดงด้วย **ไอคอน + label** ไม่พึ่งสีอย่างเดียว (WCAG)

  - [ ] 11.5 Wire models page → API จริง
    - **Deps**: 11.3, 11.4 | **Ref**: `design/components.md` — C13
    - TanStack Query + จัดการ 422 (model ไม่ฟรี) และ 403 ให้แสดงข้อความที่เข้าใจง่าย

  - [ ] 11.6 Wire chat model selector → `GET /api/models`
    - **Deps**: 11.3, 4.6, 8.8 | **Ref**: `design/components.md` — C12 · US-007
    - `hooks/useModels.ts` แทน mock model list ใน 4.6
    - แสดงเฉพาะ model ที่ `isEnabled` + ทำเครื่องหมาย default

- [ ] 12. System Prompts & User Administration

  - [ ] 12.1 System prompts endpoints
    - **Deps**: 8.4, 5.6 | **Ref**: `design/api-spec.md` — System Prompts · US-009
    - `GET` / `POST /api/system-prompts` + `PATCH` / `DELETE /api/system-prompts/{id}`
    - ADMIN + TECH_LEAD เท่านั้น (invariant I3)

  - [ ] 12.2 System prompts admin page
    - **Deps**: 11.1 | **Ref**: `design/components.md` — C13 · US-009
    - CRUD form + toggle active + แสดงจำนวน active / เพดาน 5

  - [ ] 12.3 Wire prompts page → API จริง
    - **Deps**: 12.1, 12.2 | **Ref**: `design/components.md` — C13
    - จัดการ error เมื่อ active เกิน 5

  - [ ] 12.4 User management endpoints
    - **Deps**: 6.2, 5.6 | **Ref**: `design/api-spec.md` — Users (Admin) · US-002
    - `GET /api/users` · `PATCH /api/users/{id}` (role, isActive) · `DELETE /api/users/{id}/sessions` (revoke)
    - ADMIN เท่านั้น (invariant I2) · revoke → request ถัดไป 401 ทันที (invariant I4)

  - [ ] 12.5 Users admin page
    - **Deps**: 11.1 | **Ref**: `design/components.md` — C13 · US-002
    - ตารางผู้ใช้ + role + `isActive` + แก้ role + toggle active + revoke session

  - [ ] 12.6 Wire users page → API จริง
    - **Deps**: 12.4, 12.5 | **Ref**: `design/components.md` — C13
    - confirm dialog สำหรับ revoke session และ toggle active (action ที่มีผลกระทบ)

- [ ] 13. Audit & Policy Disclosure

  - [ ] 13.1 Audit endpoints
    - **Deps**: 7.3, 5.6 | **Ref**: `design/api-spec.md` — Audit · US-013
    - `GET /api/audit` (filter + pagination) · `POST /api/audit/purge` (เกิน `AUDIT_RETENTION_DAYS`)
    - ADMIN เท่านั้น · การ purge ต้องเขียน audit ของตัวเองด้วย

  - [ ] 13.2 Audit log admin page
    - **Deps**: 11.1 | **Ref**: `design/components.md` — C13 · US-013
    - ตาราง + filter (ช่วงเวลา, action, user) + pagination
    - **ต้องไม่มีคอลัมน์ที่แสดงเนื้อหา prompt/response** (invariant I9)

  - [ ] 13.3 Wire audit page → API จริง
    - **Deps**: 13.1, 13.2 | **Ref**: `design/components.md` — C13
    - confirm dialog สำหรับ purge (action ที่ลบข้อมูลถาวร)

  - [ ] 13.4 C16 PolicyNotice modal
    - **Deps**: 3.3 | **Ref**: `design/components.md` — C16 · US-015
    - modal แสดงนโยบายการจัดการข้อมูล + ปุ่มรับทราบ
    - ระบุ known limitation ตรง ๆ: data residency ไม่รับประกัน, ใช้ OpenRouter free tier, no-training guarantee ไม่ครบ
    - แสดงครั้งแรกก่อนใช้งาน + เข้าดูซ้ำได้จากเมนู

  - [ ] 13.5 Policy acknowledgement endpoint + wire C16
    - **Deps**: 6.2, 7.3, 13.4 | **Ref**: `design/api-spec.md` — `POST /api/users/me/acknowledge-policy` · US-015
    - endpoint บันทึกการรับทราบ + audit
    - ต่อ modal C16 เข้ากับ endpoint จริง

- [ ] 14. Operations Completion

  - [ ] 14.1 Graceful shutdown
    - **Deps**: 8.7, 7.2 | **Ref**: `design/operations.md` — Graceful Shutdown
    - จับ SIGTERM/SIGINT → หยุดรับ request ใหม่ → drain SSE ที่ค้าง → ปิด Prisma → timeout บังคับ

  - [ ] 14.2 Audit retention operations
    - **Deps**: 13.1 | **Ref**: `design/operations.md` — Audit Log Operations · US-013
    - วิธีรัน purge 90 วัน + จดขั้นตอนใน README
    - หมายเหตุ: MVP เป็น manual/on-demand ไม่มี scheduler (ตรงตาม observability = Minimal)

  - [ ] 14.3 ลบ mock path ของ admin + verify full system
    - **Deps**: 11.5, 11.6, 12.3, 12.6, 13.3, 13.5, 14.1 | **Ref**: D4-4 · policy `hands-on-project` § Definition of Done
    - ลบ mock `.json` + data-access module ที่เหลือทั้งหมด (คง fallback flag ของ D4-5)
    - `npm run build` + `npm run lint` ผ่านสะอาด ไม่มี dead code
    - ✅ **verify full DoD**: ทั้ง 15 US ใช้งานได้จริงบน browser — login, chat, history, code block, attachment, model selector, auto routing, admin ทั้ง 4 หน้า, policy notice · ทดสอบด้วย role ทั้ง 3 · ไม่มี error ค้าง

### Wave 6 — Test & Verify

- [ ] 15. Unit Tests

  - [ ] 15.1 Vitest setup
    - **Deps**: 1.7 | **Ref**: `design/testing-strategy.md` — directory structure
    - `vitest.config.ts` + path alias + coverage (v8) · script `test:unit`, `test:coverage`
    - coverage target 80% บน `src/lib/services/**` และ `src/lib/auth/**`

  - [ ] 15.2 Unit — SensitiveDataScanner (C8)
    - **Deps**: 15.1, 7.1 | **Ref**: `design/testing-strategy.md` · US-012
    - ตัวอย่างจริงของแต่ละ pattern + false positive ที่ต้องไม่ตรวจจับ + Thai ID checksum ทั้งถูกและผิด

  - [ ] 15.3 Unit — ModelRouter + classifier (C5)
    - **Deps**: 15.1, 8.3 | **Ref**: `design/testing-strategy.md` · US-008
    - classifier กับ input หลายแบบ + fallback chain + model ที่ disable แล้ว

  - [ ] 15.4 Unit — RateLimiter (C7)
    - **Deps**: 15.1, 7.2 | **Ref**: `design/testing-strategy.md`
    - token refill ตามเวลา (fake timer) + concurrency cap + ปล่อย slot เมื่อ error

  - [ ] 15.5 Unit — message builder (C3)
    - **Deps**: 15.1, 8.5 | **Ref**: `design/testing-strategy.md`
    - ลำดับ message + ตัด history ตาม context window + ความพยายาม inject role

  - [ ] 15.6 Unit — services (C4, C9, C10, C11)
    - **Deps**: 15.1, 9.1, 8.4, 11.2, 7.3 | **Ref**: `design/testing-strategy.md`
    - business rule ของแต่ละ service โดย mock repository (ไม่แตะ DB จริง)

  - [ ] 15.7 Unit — guards (C2) + config (C14)
    - **Deps**: 15.1, 5.5, 5.1 | **Ref**: `design/testing-strategy.md` · US-002, US-014
    - matrix role × action + ownership + `isActive`
    - env schema: ขาด required, ค่าผิดชนิด, `NEXT_PUBLIC_OPENROUTER_API_KEY` ต้องถูกปฏิเสธ

- [ ] 16. Integration Tests & Invariants

  - [ ] 16.1 Integration harness
    - **Deps**: 15.1, 2.2 | **Ref**: `design/testing-strategy.md` — test database, helpers
    - database `ags_chat_test` แยก + migrate ก่อนรัน + truncate ระหว่าง test
    - helper `session.seedSessionCookie(userId)` (ข้าม OAuth เพราะ flow จริงต้องมี browser)
    - MSW mock OpenRouter `/models` + `/chat/completions` · script `test:integration`

  - [ ] 16.2 I1 — data isolation
    - **Deps**: 16.1, 9.2, 9.3, 8.7 | **Ref**: `design/correctness.md` — I1 · US-011
    - seed 2 user + conversation → ยิงทุกช่องทาง (GET list, GET by id, DELETE, POST chat) ด้วย session ของ A ชี้ resource ของ B → ต้อง 403 ทั้งหมด

  - [ ] 16.3 I2–I5 — RBAC + session lifecycle
    - **Deps**: 16.1, 12.4, 5.6 | **Ref**: `design/correctness.md` — I2, I3, I4, I5 · US-002
    - I2: วน loop ทุก admin route ด้วย session DEVELOPER → 403 ทุกตัว
    - I3: TECH_LEAD เข้า system-prompts ได้ แต่ users/audit/models PATCH ไม่ได้
    - I4: ลบ Session row → request ถัดไป 401
    - I5: `isActive = false` → 403 แม้ session ยังไม่หมดอายุ

  - [ ] 16.4 I6–I8 — concurrency + free-model guard
    - **Deps**: 16.1, 11.2, 12.1 | **Ref**: `design/correctness.md` — I6, I7, I8 · US-009, US-010
    - I6: ยิง POST พร้อมกัน 10 ครั้ง → active system prompt ≤ 5
    - I7: setDefault พร้อมกันหลายตัว → `isDefault = true` เหลือ 1
    - I8: mock OpenRouter คืน model ที่มีราคา → PATCH enable → 422

  - [ ] 16.5 I9, I10, I12 — audit invariants
    - **Deps**: 16.1, 8.7, 13.1 | **Ref**: `design/correctness.md` — I9, I10, I12 · US-013
    - I9: ยิง chat หลายครั้ง → query audit → ยืนยันว่าไม่มี column ใดมี substring ของ prompt
    - I10: ยิงทุกสถานการณ์ (success/429/error/blocked) → จำนวน audit row = จำนวนคำขอ
    - I12: ลบ user → audit row ยังอยู่แต่ `userId` เป็น null

  - [ ] 16.6 I11 — cascade delete
    - **Deps**: 16.1, 9.3 | **Ref**: `design/correctness.md` — I11 · US-004
    - สร้าง conversation + messages → DELETE → นับ messages = 0

  - [ ] 16.7 I13, I14 — secret boundary + env fail-fast
    - **Deps**: 16.1, 8.1, 5.1 | **Ref**: `design/correctness.md` — I13, I14 · US-014
    - I13: `npm run build` แล้ว grep `.next/static/**` ต้องไม่พบ `OPENROUTER_API_KEY` หรือค่า key
    - I14: spawn process โดยลบ env → exit code 1 + stderr มีชื่อ variable แต่ **ไม่มีค่า**

  - [ ] 16.8 Endpoint coverage sweep
    - **Deps**: 16.2, 16.3, 16.4, 16.5, 16.6 | **Ref**: `design/api-spec.md` — Traceability (17 endpoint)
    - ตรวจว่าทั้ง 17 endpoint มี integration test ครอบ happy path + auth failure + validation failure
    - endpoint ที่ยังไม่มี → เพิ่ม test ให้ครบ

- [ ] 17. Property-Based Tests

  - [ ] 17.1 fast-check setup + generators
    - **Deps**: 15.1 | **Ref**: `design/correctness.md` — Overview
    - `tests/properties/` + `*.properties.test.ts` + script `test:properties`
    - generator: ข้อความสุ่ม, secret pattern, Thai ID (checksum ถูก/ผิด), model list, timestamp

  - [ ] 17.2 P1–P4 — scanner properties
    - **Deps**: 17.1, 7.1 | **Ref**: `design/correctness.md` — P1, P2, P3, P4
    - P1: ผลลัพธ์ไม่มี substring ของค่าที่ตรวจพบ (พิสูจน์เชิงโครงสร้างว่า secret ไม่รั่วออกทาง return value)
    - P2: ฝัง secret pattern ลงข้อความสุ่มตำแหน่งใดก็ตรวจพบเสมอ
    - P3: Thai ID ตรวจพบเฉพาะที่ checksum ถูก
    - P4: deterministic + ไม่ขึ้นกับความยาว input

  - [ ] 17.3 P5, P6 — routing properties
    - **Deps**: 17.1, 8.3 | **Ref**: `design/correctness.md` — P5, P6
    - P5: ผลลัพธ์อยู่ใน allowlist เสมอ · P6: fallback chain ไม่มีตัวซ้ำและไม่มี primary ปน

  - [ ] 17.4 P7 — token bucket property
    - **Deps**: 17.1, 7.2 | **Ref**: `design/correctness.md` — P7
    - ลำดับ request สุ่ม + เวลาสุ่ม → จำนวนที่ผ่านไม่เกินโควตาในหน้าต่างเวลา

  - [ ] 17.5 P8, P9 — classifier + message builder properties
    - **Deps**: 17.1, 8.3, 8.5 | **Ref**: `design/correctness.md` — P8, P9
    - P8: classifier total function — ไม่ throw กับ input ใด ๆ รวม string ว่าง/ยาวมาก/unicode
    - P9: ลำดับ message คงเดิม + role `system` ไม่ถูกสร้างจากเนื้อหาผู้ใช้

### Wave 7 — Optional

- [ ] 18. E2E Tests (optional)

  - [ ] 18.1 Playwright setup
    - **Deps**: 1.7, 14.3 | **Ref**: `design/testing-strategy.md` — E2E · D4-6, D4 validation C1
    - `playwright.config.ts` + script `test:e2e` + `tests/e2e/*.spec.ts`
    - ใช้ `seedSessionCookie` ข้าม OAuth (flow จริงต้องมีบัญชี GitHub ทดสอบอัตโนมัติไม่ได้)

  - [ ] 18.2 E2E — core flow
    - **Deps**: 18.1 | **Ref**: `design/testing-strategy.md` — core flow
    - seeded session → ส่งข้อความ → เห็น stream → เห็นใน history → เปิดกลับมาอ่านได้

  - [ ] 18.3 E2E — admin flow
    - **Deps**: 18.1 | **Ref**: `design/testing-strategy.md`
    - ADMIN: แก้ role → toggle model → ดู audit · DEVELOPER: เข้า `/admin` → ถูกปฏิเสธ

- [ ] 19. Deployment & CI (optional)

  - [ ] 19.1 Production compose target
    - **Deps**: 14.3 | **Ref**: `design/implementation.md` — Docker Compose · D4-10
    - compose ที่ใช้ target `runner` (ไม่ bind mount, ไม่ polling)
    - verify: `docker compose up` จาก fresh clone → migrate + seed + health ผ่าน + login ได้

  - [ ] 19.2 CI pipeline
    - **Deps**: 15.1, 16.1 | **Ref**: `design/implementation.md` — Secret Scanning · D4 validation C2
    - GitHub Actions: lint → typecheck → unit → integration → gitleaks
    - ไม่มี deploy step (local workshop)

  - [ ] 19.3 README + post-workshop cleanup checklist
    - **Deps**: 19.1 | **Ref**: `design/implementation.md` — Development Setup, Post-workshop cleanup
    - setup จาก fresh clone, คำสั่งที่ใช้บ่อย, port ที่ใช้, troubleshooting Windows
    - **cleanup เมื่อจบ workshop**: revoke/rotate `OPENROUTER_API_KEY` ที่ openrouter.ai/keys, ลบ GitHub OAuth App, ล้างค่าใน `.env`, ตรวจ git history ว่าไม่มี key หลุด
    - บันทึก known limitation: ไม่มี data export / account deletion (PDPA — ต้องเพิ่มก่อน production)

---

## Task Summary

| Wave | Phase | Tasks | Status |
|:---:|---|:---:|---|
| 1 | 1. Repository & Toolchain | 1.1–1.7 (7) | ☐ |
| 1 | 2. Database, OAuth & Adapter Verification | 2.1–2.5 (5) | ☐ |
| 2 | 3. Design System Foundation | 3.1–3.4 (4) | ☐ |
| 2 | 4. Chat UI (mock) | 4.1–4.8 (8) | ☐ |
| 3 | 5. Server Foundation | 5.1–5.6 (6) | ☐ |
| 3 | 6. Authentication (real) | 6.1–6.3 (3) | ☐ |
| 3 | 7. Chat Guardrails | 7.1–7.3 (3) | ☐ |
| 3 | 8. Chat Pipeline + OpenRouter | 8.1–8.8 (8) | ☐ |
| 4 | 9. Conversation APIs | 9.1–9.4 (4) | ☐ |
| 4 | 10. Core Verification | 10.1–10.2 (2) | ☐ |
| 5 | 11. Admin Shell & Model Configuration | 11.1–11.6 (6) | ☐ |
| 5 | 12. System Prompts & User Administration | 12.1–12.6 (6) | ☐ |
| 5 | 13. Audit & Policy Disclosure | 13.1–13.5 (5) | ☐ |
| 5 | 14. Operations Completion | 14.1–14.3 (3) | ☐ |
| 6 | 15. Unit Tests | 15.1–15.7 (7) | ☐ |
| 6 | 16. Integration Tests & Invariants | 16.1–16.8 (8) | ☐ |
| 6 | 17. Property-Based Tests | 17.1–17.5 (5) | ☐ |
| 7 | 18. E2E Tests (optional) | 18.1–18.3 (3) | ☐ |
| 7 | 19. Deployment & CI (optional) | 19.1–19.3 (3) | ☐ |

**รวม 96 tasks** — บังคับ 90, optional 6

---

## Requirements Coverage

| US | เรื่อง | Tasks | Status |
|---|---|---|---|
| US-001 | Login with GitHub OAuth | 2.4, 2.5, 6.1, 6.2, 6.3 | ☐ |
| US-002 | Role-Based Access Control | 5.5, 5.6, 11.1, 12.4, 12.5, 12.6, 15.7, 16.3 | ☐ |
| US-003 | Send Message / AI Response | 4.3, 4.7, 8.1, 8.2, 8.6, 8.7, 8.8 | ☐ |
| US-004 | Conversation History | 4.2, 9.1, 9.2, 9.3, 9.4, 16.6 | ☐ |
| US-005 | Code Block Rendering | 4.4 | ☐ |
| US-006 | File Upload as Context | 4.5, 8.6 | ☐ |
| US-007 | Multi-Model Selection | 4.6, 8.2, 11.3, 11.6 | ☐ |
| US-008 | Automatic Model Routing | 8.3, 8.6, 15.3, 17.3 | ☐ |
| US-009 | Organization System Prompts | 8.4, 12.1, 12.2, 12.3, 16.4 | ☐ |
| US-010 | Model Configuration | 11.2, 11.3, 11.4, 11.5, 16.4 | ☐ |
| US-011 | Data Isolation Between Users | 5.5, 9.1, 9.3, 16.2 | ☐ |
| US-012 | Sensitive Data Detection | 7.1, 8.6, 15.2, 17.2 | ☐ |
| US-013 | Audit Logging | 7.3, 13.1, 13.2, 13.3, 14.2, 16.5 | ☐ |
| US-014 | Encryption & Secret Handling | 1.4, 5.1, 8.1, 15.7, 16.7 | ☐ |
| US-015 | Data Handling Policy Disclosure | 13.4, 13.5 | ☐ |

**Coverage: 15/15 — ไม่มี gap**

---

## Design Coverage

### Components (16)

| Component | Tasks |
|---|---|
| C1 AuthGateway | 2.5, 6.1, 6.2, 6.3 |
| C2 AuthorizationGuard | 5.5, 5.6, 15.7, 16.3 |
| C3 ChatOrchestrator | 8.5, 8.6, 8.7, 15.5, 17.5 |
| C4 ConversationService | 9.1, 9.2, 9.3, 15.6, 16.6 |
| C5 ModelRouter | 8.3, 15.3, 17.3, 17.5 |
| C6 OpenRouterClient | 8.1, 8.2, 16.7 |
| C7 RateLimiter | 7.2, 15.4, 17.4 |
| C8 SensitiveDataScanner | 7.1, 15.2, 17.2 |
| C9 SystemPromptService | 8.4, 12.1, 15.6, 16.4 |
| C10 ModelConfigService | 11.2, 11.3, 15.6, 16.4 |
| C11 AuditLogger | 7.3, 13.1, 15.6, 16.5 |
| C12 ChatUI | 3.4, 4.2–4.8, 8.8, 9.4, 11.6 |
| C13 AdminUI | 11.1, 11.4, 11.5, 12.2, 12.3, 12.5, 12.6, 13.2, 13.3 |
| C14 ConfigValidator | 5.1, 15.7, 16.7 |
| C15 HealthEndpoint | 10.1 |
| C16 PolicyNotice | 13.4, 13.5 |

### Entities (9)

ทั้ง 9 entity สร้างใน **2.1** (schema) + **2.2** (migration) + seed ใน **2.3**

| Entity | Service/API tasks |
|---|---|
| User | 6.1, 12.4 |
| Account | 2.5, 6.1 |
| Session | 2.5, 6.1, 12.4, 16.3 |
| VerificationToken | 2.1 (บังคับโดย adapter — ไม่มี flow ใช้ใน MVP) |
| Conversation | 9.1, 9.2, 9.3 |
| Message | 8.6, 9.3, 16.6 |
| ModelConfig | 11.2, 11.3 |
| SystemPrompt | 8.4, 12.1 |
| AuditLog | 7.3, 13.1, 14.2 |

### Endpoints (17)

| Endpoint | Impl | Integration test |
|---|---|---|
| `/api/auth/*` (4) | 6.2 | 16.3 |
| `POST /api/chat` | 8.7 | 16.2, 16.5 |
| `GET /api/conversations` | 9.2 | 16.2, 16.8 |
| `POST /api/conversations` | 9.2 | 16.8 |
| `GET /api/conversations/{id}` | 9.3 | 16.2, 16.8 |
| `DELETE /api/conversations/{id}` | 9.3 | 16.2, 16.6 |
| `GET /api/models` | 11.3 | 16.8 |
| `PATCH /api/models/{modelId}` | 11.3 | 16.3, 16.4 |
| `GET/POST /api/system-prompts` | 12.1 | 16.3, 16.4 |
| `PATCH/DELETE /api/system-prompts/{id}` | 12.1 | 16.3 |
| `GET /api/users` | 12.4 | 16.3 |
| `PATCH /api/users/{id}` | 12.4 | 16.3 |
| `DELETE /api/users/{id}/sessions` | 12.4 | 16.3 |
| `POST /api/users/me/acknowledge-policy` | 13.5 | 16.8 |
| `GET /api/audit` | 13.1 | 16.5 |
| `POST /api/audit/purge` | 13.1 | 16.5 |
| `GET /api/health` | 10.1 | 16.8 |

---

## Testing Coverage

| ประเภท | Tasks | ครอบคลุม |
|---|---|---|
| **Unit** | 15.1–15.7 (7) | C2, C3, C4, C5, C7, C8, C9, C10, C11, C14 |
| **Integration** | 16.1–16.8 (8) | I1–I14 ครบ 14 invariant + 17 endpoint |
| **PBT** | 17.1–17.5 (5) | P1–P9 ครบ 9 property |
| **E2E** (optional) | 18.1–18.3 (3) | core flow + admin flow |
| **Load** | — | ไม่มีใน D3 (ไม่ได้เลือก load testing tool) |

### Invariant → task

| Invariant | Task |
|---|---|
| I1 | 16.2 |
| I2, I3, I4, I5 | 16.3 |
| I6, I7, I8 | 16.4 |
| I9, I10, I12 | 16.5 |
| I11 | 16.6 |
| I13, I14 | 16.7 |

### Property → task

| Property | Task |
|---|---|
| P1, P2, P3, P4 | 17.2 |
| P5, P6 | 17.3 |
| P7 | 17.4 |
| P8, P9 | 17.5 |

### Coverage summary

| | |
|---|---|
| Components ที่มี unit test | 10 / 16 (C1 ครอบด้วย 2.5 smoke + 16.3; C6 ด้วย 16.7; C12/C13/C15/C16 เป็น UI/ops — ไม่ตั้งเป้า coverage ใน MVP ตาม `implementation.md` § Testing) |
| Endpoints ที่มี integration test | 17 / 17 |
| Invariants ที่มี test | 14 / 14 |
| Properties ที่มี test | 9 / 9 |
| Coverage target | 80% บน `src/lib/services/**` + `src/lib/auth/**` |

---

## Definition of Done

### ต่อ task

- [ ] โค้ดทำงานตาม spec ที่อ้างใน `**Ref**`
- [ ] `npm run lint` + typecheck ผ่าน
- [ ] ไม่มี hardcoded secret / ไม่มีค่าสีนอก token
- [ ] ติ๊ก `[x]` ในไฟล์นี้

### ต่อ wave (บังคับตาม policy `hands-on-project`)

- [ ] `npm run build` ผ่าน
- [ ] `docker compose up` ขึ้นได้ ไม่มี error ค้างใน console/terminal
- [ ] flow ที่อยู่ใน scope ของ wave นั้นคลิกใช้งานได้จริงบน browser
- [ ] **หยุดรอผู้ใช้ยืนยันก่อนไป wave ถัดไป**

### ต่อโปรเจกต์

- [ ] ทั้ง 15 US ทำงานได้จริง (ไม่ใช่แค่ compile ผ่าน) — verify ที่ 14.3
- [ ] unit + integration + PBT ผ่านทั้งหมด
- [ ] I13 ยืนยันแล้วว่า API key ไม่อยู่ใน client bundle
- [ ] README มี setup จาก fresh clone + post-workshop cleanup checklist

---

## Execution Waves

D4-8 เลือก **sequential** — ทุก wave รันเรียงกัน ไม่มี parallel wave ดังนั้น file ownership ไม่มีโอกาสทับกัน แต่ระบุไว้เพื่อความชัดเจนของขอบเขต

| Wave | Phases | Tasks | Gate = ยืนยันอะไรได้ | File ownership |
|:---:|---|:---:|---|---|
| **1** Setup | 1, 2 | 12 | container ขึ้น, schema+seed พร้อม, **adapter ผ่าน smoke test** | root config, `docker/`, `prisma/`, `.env.example`, `.gitleaks.toml` |
| **2** Core chat UI + mock | 3, 4 | 12 | หน้า chat ใช้งานได้บน mock ครบทุก state | `.kiro/steering/design-system.md`, `src/styles/`, `src/components/ui/`, `src/components/chat/`, `src/app/(chat)/`, `src/lib/data-access/`, mock `.json` |
| **3** Chat loop backend | 5, 6, 7, 8 | 20 | **ส่งข้อความ → AI ตอบ stream จริง** | `src/lib/config/`, `src/lib/logger.ts`, `src/lib/errors.ts`, `src/lib/db.ts`, `src/lib/auth/`, `src/lib/providers/`, `src/lib/services/{chat,model-router,rate-limit,sensitive-data,system-prompt,audit}/`, `src/app/api/{auth,chat}/`, `src/middleware.ts`, `src/hooks/useChatStream.ts` |
| **4** History + verify | 9, 10 | 6 | history ใช้ได้, mock ของ chat ถูกลบ, **core product ครบ** | `src/lib/services/conversation/`, `src/app/api/{conversations,health}/`, `src/hooks/useConversations.ts` |
| **5** Admin & governance | 11, 12, 13, 14 | 20 | admin ทั้ง 4 หน้าทำงานกับ API จริง, **ครบ 15 US** | `src/lib/services/model-config/`, `src/app/(admin)/`, `src/components/{admin,policy}/`, `src/app/api/{models,system-prompts,users,audit}/`, `src/hooks/useModels.ts` |
| **6** Test & verify | 15, 16, 17 | 20 | invariant + property ผ่านครบ | `vitest.config.ts`, `tests/unit/`, `tests/integration/`, `tests/properties/` |
| **7** Optional | 18, 19 | 6 | — | `playwright.config.ts`, `tests/e2e/`, `.github/workflows/`, `README.md`, compose production |

### เหตุผลของลำดับ

- **Wave 1 → 2**: Wave 2 ต้องมี toolchain + token pipeline พร้อม · Phase 2 อยู่ Wave 1 เพราะ smoke test Risk #1 ต้องผ่านก่อนเขียนโค้ดที่พึ่งพา adapter (D4-9) และ 2.4 (OAuth App) ต้องมาก่อน 2.5 เพราะ smoke test ต้อง login จริง
- **Wave 2 → 3**: data-access interface ที่นิ่งใน 4.1 คือสัญญาที่ Wave 3–4 ต้อง implement ตาม (D4-4) — ถ้าสลับลำดับ UI จะต้องเขียนซ้ำ
- **Wave 3 ภายใน**: foundation (5) → auth (6) → guardrails (7) → pipeline (8) · guardrails มาก่อน pipeline เพราะเป็น prerequisite ตรงของ orchestrator 8.6 การเลื่อนไปทีหลังจะทำให้ต้องเขียน orchestrator ซ้ำ
- **Wave 3 → 4**: history ต้องมี message ที่ persist จาก chat loop ก่อน จึงตรวจได้จริง
- **Wave 4 → 5**: core product ต้องผ่าน DoD ก่อน แล้วจึงเพิ่ม admin — ถ้า admin พังจะไม่กระทบสิ่งที่ verify แล้ว
- **Wave 5 → 6**: test เขียนหลังตาม D4-2 (test-after) และ policy ให้ test เป็นลำดับ 5
- **Wave 6 → 7**: E2E ต้องมีระบบที่ผ่าน integration แล้ว

---

## Revision History

### v2 — 2025-08-25 (เรียบเรียงลำดับความสำคัญใหม่)

| # | ปัญหาใน v1 | การแก้ |
|---|---|---|
| 1 | **Bug**: task 2.4 (smoke test) ระบุว่าต้อง login GitHub จริง แต่ `Deps` ไม่ได้อ้าง task ที่ register OAuth App + กรอก `GITHUB_ID`/`GITHUB_SECRET` → ทำตามลำดับที่เขียนไว้จะรันไม่ได้ | สลับลำดับ: 2.4 = OAuth App + env, 2.5 = smoke test (`Deps: 2.2, 2.4`) |
| 2 | ระบบใช้งานจริงได้ครั้งแรกที่ task #51/91 (56%) — ก่อนนั้น verify ได้แค่ UI บน mock | ย้าย admin ออกจากเส้นทาง core → milestone มาที่ #44/96 (46%) |
| 3 | Wave 3 เป็น gate เดียวยาว 31 task ทำให้กลไก "หยุดรอยืนยันจบ wave" ของ policy แทบไม่มีความหมาย | แยกเป็น Wave 3 (20) + Wave 4 (6) · gate ยาวสุดเหลือ 20 |
| 4 | Admin UI 6 หน้าถูกสร้างใน Wave 2 แล้วรอ 31 task โดยไม่ถูก validate | ย้ายไป Wave 5 จับคู่ UI + API ต่อฟีเจอร์ (ดู Add-on T1) |
| 5 | Task 10.6 (v1) wire admin UI 4 หน้าในหนึ่ง task — multi-concern ขัด D4-7 | แยกเป็น 11.5, 12.3, 12.6, 13.3 (ต่อฟีเจอร์) |
| 6 | Model selector (4.6) ไม่มี task ต่อเข้า `GET /api/models` จริง — ค้างที่ mock ตลอด | เพิ่ม 11.6 |
| 7 | Task 11.4 (v1) ลบ mock ทั้งหมดใน Wave 4 แต่ admin ยังใช้ mock อยู่ | แยกเป็น 10.2 (ลบ mock ของ chat/conversation) + 14.3 (ลบ mock ของ admin + verify ครบ 15 US) |
| 8 | Scanner / rate limiter / audit อยู่ในกลุ่ม "server foundation" ทำให้ไม่เห็นว่าเป็น prerequisite ตรงของ orchestrator | แยกเป็น Phase 7 "Chat Guardrails" วางไว้ก่อน Phase 8 |

**ผลรวม**: 91 → 96 tasks · 16 → 19 phases · 6 → 7 waves · milestone 56% → 46% · gate ยาวสุด 31 → 20

---

## Notes

### Technical debt ที่รับไว้แล้ว

| # | เรื่อง | เหตุผล |
|---|---|---|
| 1 | Rate limiter เป็น in-memory | state หายเมื่อ restart, ไม่ shared ข้าม instance — ยอมรับได้เพราะ single instance (D3-11, D3-16) |
| 2 | ไม่มี data export / account deletion | PDPA gap ที่บันทึกไว้ — **ต้องเพิ่มก่อน production** |
| 3 | Audit purge เป็น manual | ไม่มี scheduler ตาม observability = Minimal (D3-17) |
| 4 | `VerificationToken` ไม่มี flow ใช้ | ตารางบังคับโดย NextAuth adapter |
| 5 | Coverage ไม่ตั้งเป้าบน `components/` | โฟกัสที่ชั้นที่มี business logic + security invariant |
| 6 | E2E ทดสอบ OAuth flow จริงไม่ได้ | ต้องมี browser + บัญชี GitHub — ใช้ seeded session cookie แทน |
| 7 | Admin ไม่ผ่านขั้น mock-first | ตีความว่า admin อยู่ใน policy ข้อ 4 ไม่ใช่ข้อ 2/3 (Add-on T1) — ถ้าตีความต่างต้องกลับไปใช้โครง v1 |

### Known limitations (จาก design — ไม่ใช่ debt ที่แก้ได้ในโปรเจกต์นี้)

- Data residency ไม่รับประกัน (OpenRouter routing)
- Free tier rate limit อยู่นอกการควบคุมของเรา
- No-training guarantee ไม่ครบทุก model
- Auth identity อยู่ที่ GitHub — ผู้ใช้ที่ไม่มีบัญชี GitHub เข้าไม่ได้

### Future enhancements (out of scope)

Admin billing/chargeback · Red/Blue team features · repository indexing · model fine-tuning · Redis-backed rate limit สำหรับ multi-instance · data export/deletion API (PDPA)
