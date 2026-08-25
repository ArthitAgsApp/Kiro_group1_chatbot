# Design Document: AGS AI Developer Assistant

## Summary
- **Architecture**: Layered monolith ใน Next.js app เดียว — single service ลด operational overhead ให้เหมาะกับ workshop scale และตัด network hop ภายในออก
- **Stack**: Next.js 16 + React 19 + Tailwind 4 / Next.js Route Handlers (Node 24) / PostgreSQL 17 + Prisma 7 / Docker Compose (2 containers)
- **Components**: 16 — AuthGateway, AuthorizationGuard, ChatOrchestrator, ConversationService, ModelRouter, OpenRouterClient, RateLimiter, SensitiveDataScanner, SystemPromptService, ModelConfigService, AuditLogger, ChatUI, AdminUI, ConfigValidator, HealthEndpoint, PolicyNotice
- **Entities**: 9 — User, Account, Session, VerificationToken, Conversation, Message, ModelConfig, SystemPrompt, AuditLog
- **Endpoints**: 17 — `POST /api/chat` (SSE), conversations CRUD, models, system-prompts, users, audit, health
- **Integrations**: OpenRouter API (free-tier LLM), GitHub OAuth
- **Testing**: PBT Yes (9 properties) — NFR Yes
- **Key Decisions**: (1) single Next.js service ไม่แยก backend (2) GitHub OAuth + database session แทน credentials (3) OpenRouter free-tier เท่านั้น พร้อม server-side allowlist

---

## Architecture

### System Context Diagram

```
                            ┌─────────────────┐
                            │    Developer    │
                            │  (5–10 users)   │
                            └────────┬────────┘
                                     │ HTTPS
                                     ▼
    ╔════════════════════════════════════════════════════════════════╗
    ║              Docker Compose (Docker Desktop / Windows)         ║
    ║                                                                ║
    ║  ┌──────────────────────────────────────────────────────────┐  ║
    ║  │            app  (node:24-alpine, port 3000)              │  ║
    ║  │                                                          │  ║
    ║  │  ┌────────────────────────────────────────────────────┐  │  ║
    ║  │  │  React 19 UI                                       │  │  ║
    ║  │  │  C12 ChatUI · C13 AdminUI · C16 PolicyNotice        │  │  ║
    ║  │  └───────────────────────┬────────────────────────────┘  │  ║
    ║  │                          │ fetch + SSE                   │  ║
    ║  │  ┌───────────────────────▼────────────────────────────┐  │  ║
    ║  │  │  Route Handlers  (17 endpoints)                    │  │  ║
    ║  │  └───────────────────────┬────────────────────────────┘  │  ║
    ║  │  ┌───────────────────────▼────────────────────────────┐  │  ║
    ║  │  │  C2 AuthorizationGuard  (middleware + guards)      │  │  ║
    ║  │  └───────────────────────┬────────────────────────────┘  │  ║
    ║  │  ┌───────────────────────▼────────────────────────────┐  │  ║
    ║  │  │  Service layer                                     │  │  ║
    ║  │  │  C1 Auth · C3 Chat · C4 Conversation · C5 Router   │  │  ║
    ║  │  │  C7 RateLimit · C8 Scanner · C9 Prompt             │  │  ║
    ║  │  │  C10 ModelConfig · C11 Audit                       │  │  ║
    ║  │  └──────────┬─────────────────────────┬───────────────┘  │  ║
    ║  │             │ Prisma                  │ C6 OpenRouter    │  ║
    ║  │             ▼                         │    Client        │  ║
    ║  └─────────────┼─────────────────────────┼──────────────────┘  ║
    ║                │                         │  ⚠ API key boundary ║
    ║  ┌─────────────▼─────────────┐           │                     ║
    ║  │  postgres:17-alpine       │           │                     ║
    ║  │  volume: pgdata           │◀── C15 Health                   ║
    ║  └───────────────────────────┘           │                     ║
    ╚══════════════════════════════════════════╪═════════════════════╝
                          │                    │
                   HTTPS  │                    │  HTTPS
                          ▼                    ▼
              ┌──────────────────┐   ┌──────────────────────┐
              │  GitHub OAuth    │   │   OpenRouter API     │
              │  (authentication)│   │   free-tier models   │
              └──────────────────┘   └──────────┬───────────┘
                                                │
                                   ┌────────────┴────────────┐
                                   ▼            ▼            ▼
                            minimax-m3    glm-5.2      inkling
                             (default)     (code)      (general)
```

### Technology Stack

| Layer | Technology | Version |
|---|---|---|
| **Frontend** | Next.js (App Router), React, Tailwind CSS, TanStack Query, Zustand | 16.3.2 / 19.2.8 / 4.3.3 / 5.102.3 / 5.0.15 |
| **Backend** | Next.js Route Handlers + Server Actions บน Node.js | 16.3.2 / Node 24 LTS |
| **Auth** | NextAuth (GitHub provider) + Prisma adapter | 4.24.15 / 1.0.7 |
| **Database** | PostgreSQL + Prisma ORM & Migrate | 17-alpine / 7.9.1 |
| **LLM** | OpenRouter API ผ่าน `openai` SDK (OpenAI-compatible) | 7.5.0 |
| **Validation** | Zod | 4.4.3 |
| **Logging** | pino | 10.3.1 |
| **Testing** | Vitest, fast-check, Playwright, MSW | 4.1.11 / 4.9.0 / TBD / TBD |
| **Language** | TypeScript | 5.9.2 |
| **Infrastructure** | Docker Compose (2 services) | — |

รายละเอียดและเหตุผลของแต่ละเวอร์ชันอยู่ใน `decisions-design.md § Version Map`

### Key Design Decisions

1. **Single Next.js service ไม่แยก backend (D3-2)** — ถ้าแยก NestJS จะได้ 3-4 container ที่ต้องจัดการ CORS, service discovery และ health check ระหว่างกันบน Docker Desktop ซึ่งกินเวลามากกว่าตัวงานจริง ที่ scale 5-10 users ไม่ได้ประโยชน์จากการแยก

2. **GitHub OAuth + database session แทน Credentials** — NextAuth v4 Credentials provider รองรับเฉพาะ JWT session ซึ่งขัดกับ D3-9 การเปลี่ยนไป OAuth ได้ประโยชน์สองชั้น: ไม่ต้องเก็บ password (ตัด attack surface) และ revoke session ได้ทันที ผลพลอยได้คือถ้า GitHub ล่ม ผู้ใช้ที่ login อยู่แล้วยังใช้งานต่อได้เพราะ session อยู่ใน DB ของเรา

3. **API key boundary บังคับด้วย compiler ไม่ใช่ code review** — `providers/openrouter/client.ts` ประกาศ `import 'server-only'` ที่บรรทัดแรก ถ้ามีใครเผลอ import จาก client component build จะพังทันที ทำให้กฎ "key ไม่ถึง browser" (US-003, US-014) บังคับได้จริง

4. **Model allowlist อยู่ใน DB ฝั่ง server + ตรวจ pricing กับ OpenRouter ก่อน enable** — client ส่ง model id อะไรมาก็ต้องผ่านการตรวจ และ admin จะเปิด model ที่มีค่าใช้จ่ายไม่ได้ รักษา constraint zero LLM cost ที่ระดับโค้ดไม่ใช่ที่ระดับความตั้งใจ

5. **Sensitive data scanner ทำงานฝั่ง server และคืนเฉพาะ category** — ถ้าตรวจฝั่ง client ผู้ใช้ยิง API ตรงก็ข้ามได้ และการคืนเฉพาะประเภท (ไม่คืนค่าที่ match) ทำให้ค่า secret ไม่มีทางไหลไป log/audit ได้เชิงโครงสร้าง — พิสูจน์ด้วย property P1

6. **In-memory rate limiter + global concurrency cap (D3-11)** — single instance ทำให้ in-memory ถูกต้องเชิงความหมายและตัด Redis container ออกได้ ที่สำคัญคือมี global cap ด้วยไม่ใช่แค่ per-user เพราะ free tier จำกัดที่ระดับ account ผู้ใช้ 5 คนยิงพร้อมกันก็ชนได้แม้แต่ละคนยังไม่เกินโควตาตัวเอง

7. **Audit log แยกจาก application log** — audit อยู่ในตาราง PostgreSQL (retention ≥ 90 วัน, query ได้ด้วย SQL) ส่วน application log ไป stdout ตาม Docker convention คนละวัตถุประสงค์คนละอายุการเก็บ

---

## Traceability

| Requirement | Component(s) | API Endpoint(s) | Data Entity | Design File | Status |
|---|---|---|---|---|---|
| US-001 Login with GitHub OAuth | C1, C14 | `GET/POST /api/auth/*` | User, Account, Session | components.md, integration.md | ✅ Covered |
| US-002 Role-Based Access Control | C1, C2, C13, C11 | `GET /api/users`, `PATCH /api/users/{id}`, `DELETE /api/users/{id}/sessions` | User, Session, AuditLog | components.md, api-spec.md | ✅ Covered |
| US-003 Send Message & AI Response | C3, C6, C12, C2 | `POST /api/chat` (SSE) | Message, Conversation | components.md, api-spec.md, integration.md | ✅ Covered |
| US-004 Conversation History | C4, C12 | `GET/POST /api/conversations`, `GET/DELETE /api/conversations/{id}` | Conversation, Message | components.md, data-model.md | ✅ Covered |
| US-005 Code Block Rendering | C12 | — (client-side rendering ของ `/api/chat` response) | — | components.md § C12 | ✅ Covered |
| US-006 File Upload as Context | C3, C12, C8 | `POST /api/chat` (field `attachment`) | Message.attachmentName | components.md, api-spec.md | ✅ Covered |
| US-007 Multi-Model Selection | C5, C10, C12 | `GET /api/models` | ModelConfig | components.md, data-model.md | ✅ Covered |
| US-008 Automatic Model Routing | C5, C6, C7 | `POST /api/chat` | ModelConfig | components.md § C5, integration.md § Fallback chain | ✅ Covered |
| US-009 Organization System Prompts | C9, C13, C3 | `GET/POST /api/system-prompts`, `PATCH/DELETE /api/system-prompts/{id}` | SystemPrompt | components.md, api-spec.md | ✅ Covered |
| US-010 Model Configuration | C10, C13, C6 | `PATCH /api/models/{modelId}` | ModelConfig | components.md, api-spec.md | ✅ Covered |
| US-011 Data Isolation | C2, C4 | ทุก `/api/conversations/*`, `/api/chat` | Conversation, Message | components.md § C2/C4, correctness.md § I1 | ✅ Covered |
| US-012 Sensitive Data Detection | C8, C3, C11 | `POST /api/chat` (409 response) | AuditLog.detectionCategory | components.md § C8, correctness.md § P1–P4 | ✅ Covered |
| US-013 Audit Logging | C11, C13 | `GET /api/audit`, `POST /api/audit/purge` | AuditLog | components.md, data-model.md, operations.md | ✅ Covered |
| US-014 Encryption & Secret Handling | C14, C6, C1 | — (cross-cutting) | Account (token storage) | implementation.md, operations.md, nfr.md | ✅ Covered |
| US-015 Data Handling Policy Disclosure | C16, C12 | `POST /api/users/me/acknowledge-policy` | User.policyAcknowledgedAt | components.md § C16, api-spec.md | ✅ Covered |

### Coverage Summary

- **Requirements covered**: 15 / 15 จาก requirements.md
- **Gaps**: ไม่มี
- **Components without direct requirement**: C15 HealthEndpoint — infrastructure ที่จำเป็นต่อ Docker healthcheck ตาม D3-19 สนับสนุน US-014 ในแง่ operational readiness (justified)

---

## Open Questions & Risks

| # | Question / Risk | Impact | Status |
|---|---|---|---|
| 1 | `@next-auth/prisma-adapter@1.0.7` (2023) กับ Prisma 7.9.1 — peer range ครอบคลุมแต่ยังไม่ได้รันจริง | High | **Mitigated** — pin generator `prisma-client-js`, ตั้ง smoke test เป็น task แรกของ implementation, มี fallback 2 ทาง (custom adapter / Auth.js v5) ดู implementation.md § Risk |
| 2 | `postgres:17-alpine` และเวอร์ชันของ Playwright / MSW / pino-pretty ยังไม่ verify | Low | **Open** — resolve ตอน implementation task แรก |
| 3 | Free tier rate limit จริงของ OpenRouter ไม่ทราบตัวเลขแน่ชัด | Medium | **Mitigated** — ตั้ง conservative default (20 req/5min ต่อผู้ใช้, concurrency 5) + fallback chain + ปรับได้ผ่าน env |
| 4 | Bootstrap admin ต้องใช้ email ที่ตรงกับ public email ใน GitHub | Medium | **Mitigated** — บันทึกใน data-model.md § Seed และต้องเขียนใน README |
| 5 | TypeScript 7.0.2 เป็น latest แต่ ecosystem ยังตามไม่ทัน | Low | **Mitigated** — pin 5.9.2 ตามกฎ prefer-previous-stable |
| 6 | Data residency ทำตาม requirement เดิมไม่ได้ (OpenRouter route ทั่วโลก) | High | **Accepted** — known limitation, production path คือ self-hosted model หรือ paid tier ที่ระบุ region |
| 7 | Auth identity อยู่ที่ GitHub ไม่ใช่ในองค์กร | Medium | **Accepted** — production path คือ GitLab self-hosted OIDC โดยไม่ต้องเปลี่ยนโครงสร้าง adapter/session |
| 8 | ไม่มี data export / account deletion สำหรับเจ้าของข้อมูล (PDPA) | Medium | **Open** — ต้องเพิ่มก่อน production, ไม่อยู่ใน MVP scope |
| 9 | In-memory rate limit state หายเมื่อ container restart | Low | **Accepted** — workshop scale, ทางแก้คือ Redis เมื่อ scale หลาย instance |
| 10 | ไม่มี automated database backup | Low | **Accepted** — workshop data สร้างใหม่ได้ด้วย seed; ต้องมี `pg_dump` + ทดสอบ restore ก่อน production |

---

## Detailed Specifications

- [Components](design/components.md) — 16 components, dependency graph, data flow ของการส่งข้อความหนึ่งครั้ง
- [Data Model](design/data-model.md) — 9 entities, ER diagram, access patterns, migration & seed
- [API Specification](design/api-spec.md) — 17 endpoints, SSE event schema, error codes
- [Integration](design/integration.md) — OpenRouter (fallback chain, error mapping), GitHub OAuth (setup steps)
- [Implementation](design/implementation.md) — directory structure, Docker Compose, Windows notes, env variables
- [Operations](design/operations.md) — logging (per-component + redact), health, graceful shutdown, audit ops
- [Testing Strategy](design/testing-strategy.md) — frameworks, mock strategy, coverage mapping
- [Correctness Properties](design/correctness.md) — 9 PBT properties + 14 integration invariants
- [Non-Functional Requirements](design/nfr.md) — performance targets, security controls, OWASP mapping, PDPA

---

## External References

| Source | Type | Used in |
|---|---|---|
| [NextAuth.js Credentials provider docs](https://next-auth.js.org/providers/credentials) | Documentation | ยืนยันข้อจำกัด JWT-only ที่นำไปสู่การเปลี่ยนเป็น OAuth — decisions-design.md § Add-on |
| OpenRouter models API (`GET /api/v1/models`) | API | free-tier model IDs, context windows, coding benchmarks — data-model.md § ModelConfig seed |
| npm registry (`/{package}/latest`) | Package registry | version resolution ทั้งหมด — decisions-design.md § Version Map |
| `ui-mockup.html` | UI mockup | layout 3 ส่วนของ chat interface — components.md § C12 |
| `initial-requirements/project-requirements/Usecase 1 - Chat bot LLM.md` | Requirements | FR-02, NFR-02, EX-01, BR-02 |

> เนื้อหาจากแหล่งภายนอกถูกเรียบเรียงใหม่เพื่อให้สอดคล้องกับข้อกำหนดด้านลิขสิทธิ์
