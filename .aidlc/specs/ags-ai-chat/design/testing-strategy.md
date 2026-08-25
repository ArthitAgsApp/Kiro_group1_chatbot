# Testing Strategy

## Overview

| หัวข้อ | ค่า |
|---|---|
| Philosophy | Test-After สำหรับ UI, **Test-First สำหรับ security invariant** (data isolation, RBAC, sensitive data detection) |
| Coverage target | 80% บน `src/lib/services/**` และ `src/lib/auth/**` — ไม่ตั้งเป้าบน `components/` ใน MVP |
| Test pyramid | unit ~60% · integration ~30% · E2E ~10% |

เหตุผลที่ security invariant ต้องเขียน test ก่อน: US-002, US-011, US-012 เป็นข้อกำหนดที่ถ้าพลาดจะรู้ตัวยากจากการใช้งานปกติ (ไม่มี error ให้เห็น แค่ข้อมูลรั่ว) ต่างจาก UI bug ที่เห็นทันที

---

## Frameworks

| ระดับ | Framework | เวอร์ชัน | หมายเหตุ |
|---|---|---|---|
| Unit | Vitest | 4.1.11 | environment `node` สำหรับ service, `jsdom` สำหรับ component |
| Integration | Vitest + Prisma + PostgreSQL จริง | 4.1.11 / 7.9.1 | DB แยก `ags_chat_test` — ไม่ mock Prisma |
| Property-based | fast-check | 4.9.0 | D3-15 — ดู correctness.md |
| E2E | Playwright | resolve ตอน implement | เฉพาะ core flow |
| HTTP mocking | MSW | resolve ตอน implement | mock OpenRouter ที่ระดับ HTTP |
| Component | @testing-library/react | resolve ตอน implement | |

**ทำไม integration test ใช้ DB จริงไม่ mock Prisma**: invariant ที่ต้องพิสูจน์ (I1 data isolation, I6/I7 concurrent business rule, I11 cascade delete) เป็นพฤติกรรมของ **query และ constraint ระดับ DB** การ mock Prisma จะทดสอบแค่ว่าเราเรียก mock ถูก ไม่ได้พิสูจน์ว่า query กรองข้อมูลจริง

---

## Test Architecture

```
tests/
├── setup/
│   ├── global-setup.ts         # migrate ags_chat_test ครั้งเดียวก่อนทุก suite
│   ├── db.ts                   # truncateAll(), withTransaction()
│   ├── factories.ts            # createUser, createConversation, createMessage
│   ├── session.ts              # mockSession(role), seedSessionCookie()
│   └── msw.ts                  # OpenRouter handlers + SSE fixtures
│
├── unit/
│   ├── services/
│   │   ├── model-router/classifier.test.ts
│   │   ├── sensitive-data/scanner.test.ts        # example-based (PBT อยู่แยก)
│   │   ├── rate-limit/token-bucket.test.ts
│   │   ├── chat/message-builder.test.ts
│   │   └── system-prompt/service.test.ts
│   ├── lib/
│   │   ├── config/env.test.ts
│   │   └── errors.test.ts
│   └── components/
│       ├── CodeBlock.test.tsx
│       ├── ModelSelector.test.tsx
│       └── SensitiveDataDialog.test.tsx
│
├── integration/                # I1–I14 (ดู correctness.md)
│   ├── data-isolation.test.ts
│   ├── rbac.test.ts
│   ├── session-lifecycle.test.ts
│   ├── business-rules.test.ts
│   ├── audit.test.ts
│   ├── cascade.test.ts
│   ├── secret-boundary.test.ts
│   ├── chat-flow.test.ts       # /api/chat ครบทุกเส้นทาง (success/429/error/blocked)
│   └── conversations.test.ts
│
├── properties/                 # P1–P9 (ดู correctness.md)
│   ├── sensitive-data.properties.test.ts
│   ├── model-router.properties.test.ts
│   ├── rate-limit.properties.test.ts
│   └── message-builder.properties.test.ts
│
└── e2e/
    ├── auth.spec.ts
    ├── chat.spec.ts
    └── admin.spec.ts
```

### Naming conventions

| ประเภท | รูปแบบ |
|---|---|
| Unit / Integration | `*.test.ts` |
| Property-based | `*.properties.test.ts` |
| E2E | `*.spec.ts` |
| Test case | `describe('ComponentName.methodName')` + `it('ทำอะไรเมื่อเงื่อนไขใด')` |

### Shared utilities

| Utility | หน้าที่ |
|---|---|
| `factories.createUser({ role, isActive })` | สร้าง user ใน DB พร้อม default ที่สมเหตุสมผล |
| `factories.createConversation({ userId, withMessages })` | สร้าง conversation + messages |
| `session.mockSession(role)` | mock `auth()` ให้คืน session ที่กำหนด role — ใช้ใน integration test |
| `session.seedSessionCookie(userId)` | สร้าง Session row + คืน cookie string — ใช้ใน E2E เพื่อข้าม OAuth |
| `db.truncateAll()` | truncate ทุกตารางตามลำดับ FK |
| `msw.openRouterSuccess(chunks)` | mock stream สำเร็จ |
| `msw.openRouterRateLimited()` | mock 429 |
| `msw.openRouterError(status)` | mock 4xx/5xx |
| `msw.openRouterTimeout()` | mock ไม่ตอบ |

### Test data management

| หัวข้อ | วิธี |
|---|---|
| Isolation | `truncateAll()` ใน `beforeEach` ของ integration suite |
| Migration | `global-setup.ts` รัน `prisma migrate deploy` บน `ags_chat_test` ครั้งเดียว |
| Seed | ไม่ใช้ production seed — แต่ละ test สร้างข้อมูลที่ต้องการเองผ่าน factory |
| Parallelism | integration suite รันแบบ `singleThread` เพื่อไม่ให้ truncate ชนกัน; unit และ properties รัน parallel ได้ |

---

## Mock Strategy

| สิ่งที่ต้อง mock | วิธี | เหตุผล |
|---|---|---|
| OpenRouter API | MSW intercept `POST https://openrouter.ai/api/v1/chat/completions` | ไม่เปลือง free tier quota, ควบคุม error path ได้ครบ, test รันได้ offline |
| OpenRouter `/models` | MSW | ทดสอบ I8 (ปฏิเสธ model ที่ไม่ฟรี) ต้องควบคุม pricing ใน response |
| GitHub OAuth | mock `auth()` (integration) / seed session cookie (E2E) | OAuth flow จริงต้องมี browser + บัญชี GitHub ทดสอบไม่ได้อัตโนมัติ |
| PostgreSQL | **ไม่ mock** — ใช้ container จริง | ดูเหตุผลใน § Frameworks |
| เวลา | `vi.useFakeTimers()` | ทดสอบ token bucket window (P7) และ session expiry |
| Streaming | SSE fixture ที่บันทึก chunk sequence จริง | ทดสอบ parser + re-encode ตรงตามที่ provider ส่งจริง |

**SSE fixture ต้องครอบคลุม**

| Fixture | ทดสอบอะไร |
|---|---|
| `stream-success-with-usage.txt` | happy path ที่ได้ `usage` มาครบ |
| `stream-success-no-usage.txt` | provider ไม่ส่ง `usage` → ต้องบันทึก `null` ไม่ประมาณค่า (ดู integration.md) |
| `stream-interrupted.txt` | ขาดกลางทาง → ต้องไม่บันทึก assistant message |
| `stream-with-code-block.txt` | มี fenced code block → ทดสอบ render ฝั่ง UI |

---

## Environment

### Test database

```bash
# ใช้ container postgres เดียวกัน แยก database
DATABASE_URL_TEST="postgresql://ags:changeme@localhost:5432/ags_chat_test"
```

`global-setup.ts`
1. `CREATE DATABASE ags_chat_test` ถ้ายังไม่มี
2. `prisma migrate deploy` ด้วย `DATABASE_URL=$DATABASE_URL_TEST`
3. ไม่ seed — factory จัดการเอง

### Test env variables

| Variable | ค่าใน test | หมายเหตุ |
|---|---|---|
| `DATABASE_URL` | `...ags_chat_test` | ชี้ DB แยก |
| `OPENROUTER_API_KEY` | `sk-or-v1-test-placeholder` | ไม่ถูกใช้จริงเพราะ MSW intercept |
| `GITHUB_ID` / `GITHUB_SECRET` | `test-id` / `test-secret` | ไม่ถูกใช้จริง |
| `NEXTAUTH_SECRET` | `test-secret-at-least-32-characters-long` | |
| `NEXTAUTH_URL` | `http://localhost:3000` | |
| `BOOTSTRAP_ADMIN_EMAIL` | `admin@test.local` | |
| `RATE_LIMIT_PER_USER` | `1000` | สูงพอไม่ให้ rate limit รบกวน test อื่น; test ของ P7 ตั้งค่าเองแยก |
| `LOG_LEVEL` | `silent` | ไม่ให้ log รบกวน output |

เก็บใน `.env.test` (gitignored) พร้อม `.env.test.example`

### CI integration

```
lint  →  typecheck  →  unit + properties  →  integration (ต้องมี postgres service)  →  build  →  gitleaks
```

E2E ไม่รันใน CI ของ workshop — ต้องมี browser + OAuth session ที่ seed ไว้ ให้รันเฉพาะ local

---

## Coverage Mapping

### Per component

| Component | Unit | Integration | PBT | E2E |
|---|:---:|:---:|:---:|:---:|
| C1 AuthGateway | — | ✅ I4, I5 | — | ✅ auth.spec |
| C2 AuthorizationGuard | ✅ guards | ✅ I1, I2, I3 | — | — |
| C3 ChatOrchestrator | ✅ message-builder | ✅ chat-flow | ✅ P9 | ✅ chat.spec |
| C4 ConversationService | — | ✅ I1, I11 | — | ✅ chat.spec |
| C5 ModelRouter | ✅ classifier | ✅ chat-flow (fallback) | ✅ P5, P6, P8 | — |
| C6 OpenRouterClient | ✅ error mapping | ✅ ผ่าน MSW | — | — |
| C7 RateLimiter | ✅ token-bucket | ✅ chat-flow (429) | ✅ P7 | — |
| C8 SensitiveDataScanner | ✅ examples | ✅ chat-flow (409) | ✅ P1–P4 | — |
| C9 SystemPromptService | ✅ service | ✅ I6 | — | ✅ admin.spec |
| C10 ModelConfigService | — | ✅ I7, I8 | — | ✅ admin.spec |
| C11 AuditLogger | — | ✅ I9, I10, I12 | — | — |
| C12 ChatUI | ✅ CodeBlock, ModelSelector, dialog | — | — | ✅ chat.spec |
| C13 AdminUI | — | — | — | ✅ admin.spec |
| C14 ConfigValidator | ✅ env | ✅ I14 | — | — |
| C15 HealthEndpoint | — | ✅ health | — | — |
| C16 PolicyNotice | ✅ component | ✅ acknowledge endpoint | — | — |

### Per endpoint

| Endpoint | Integration | E2E |
|---|:---:|:---:|
| `POST /api/chat` | ✅ ทุกเส้นทาง (success, 400, 403, 409, 429, 502, 504) | ✅ |
| `GET /api/conversations` | ✅ I1 | ✅ |
| `POST /api/conversations` | ✅ | ✅ |
| `GET /api/conversations/{id}` | ✅ I1 | ✅ |
| `DELETE /api/conversations/{id}` | ✅ I1, I11 | — |
| `GET /api/models` | ✅ | ✅ |
| `PATCH /api/models/{modelId}` | ✅ I7, I8 | ✅ |
| `GET/POST /api/system-prompts` | ✅ I6 | ✅ |
| `PATCH/DELETE /api/system-prompts/{id}` | ✅ | — |
| `GET /api/users` | ✅ I2, I3 | ✅ |
| `PATCH /api/users/{id}` | ✅ I5 + last-admin rule | ✅ |
| `DELETE /api/users/{id}/sessions` | ✅ I4 | — |
| `POST /api/users/me/acknowledge-policy` | ✅ | ✅ |
| `GET /api/audit` | ✅ I9 | ✅ |
| `POST /api/audit/purge` | ✅ | — |
| `GET /api/health` | ✅ | — |

### Critical paths ที่ต้องมี E2E

| Flow | Spec | Story |
|---|---|---|
| Login → เห็นหน้า chat ว่าง → ส่งข้อความ → ได้คำตอบ streaming → refresh แล้วยังเห็นประวัติ | `chat.spec.ts` | US-001, US-003, US-004 |
| Login → ส่งข้อความที่มี API key → เห็น warning → ยกเลิก → แก้ข้อความ → ส่งผ่าน | `chat.spec.ts` | US-012 |
| Login เป็น DEVELOPER → เข้า `/admin` → เห็น Access Denied | `auth.spec.ts` | US-002 |
| Login เป็น ADMIN → เปลี่ยน role ของ user → toggle model → เห็น audit log | `admin.spec.ts` | US-002, US-010, US-013 |

---

## Run Commands

```bash
npm run test:unit           # vitest run tests/unit
npm run test:integration    # vitest run tests/integration --poolOptions.threads.singleThread
npm run test:properties     # vitest run tests/properties
npm run test:e2e            # playwright test
npm run test                # unit + properties + integration
npm run test:coverage       # vitest run --coverage
npm run test:watch          # vitest tests/unit
```

**ใน Docker**
```bash
docker compose exec app npm run test
```

---

## Traceability

| Testing concern | Design artifact |
|---|---|
| Property definitions (P1–P9) | correctness.md |
| Integration invariants (I1–I14) | correctness.md |
| Component coverage | components.md |
| Endpoint coverage | api-spec.md |
| Mock targets | integration.md § Integration Testing Strategy |
| Directory structure | implementation.md § Directory structure |
| Test env variables | implementation.md § Environment variables |
