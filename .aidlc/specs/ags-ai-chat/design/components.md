# Components

## Overview

สถาปัตยกรรมเป็น **layered ภายใน Next.js app เดียว** (D3-2): Route Handler / Server Action รับคำขอ → Service layer ถือ business logic + authorization → Repository layer แตะ DB ผ่าน Prisma → Provider layer คุยกับ OpenRouter

หลักการแบ่ง: หนึ่ง component = หนึ่งความรับผิดชอบเชิงธุรกิจ ไม่ใช่หนึ่งไฟล์ Route handler เป็นชั้นบาง ห้ามมี business logic — ทำให้ทดสอบ service ได้โดยไม่ต้องยิง HTTP

**Dependency rule**: UI → Route/Action → Service → Repository → Prisma ห้ามข้ามชั้น และห้าม Service เรียก Service ที่เรียกกลับมาหาตัวเอง (ไม่มี cycle — ดู interaction diagram)

| # | Component | Layer | ครอบคลุม stories |
|---|-----------|-------|------------------|
| C1 | AuthGateway | Auth | US-001 |
| C2 | AuthorizationGuard | Auth | US-002, US-011 |
| C3 | ChatOrchestrator | Service | US-003, US-006 |
| C4 | ConversationService | Service | US-004, US-011 |
| C5 | ModelRouter | Service | US-007, US-008 |
| C6 | OpenRouterClient | Provider | US-003, US-008 |
| C7 | RateLimiter | Service | US-008, NFR |
| C8 | SensitiveDataScanner | Service | US-012 |
| C9 | SystemPromptService | Service | US-009 |
| C10 | ModelConfigService | Service | US-007, US-010 |
| C11 | AuditLogger | Service | US-013 |
| C12 | ChatUI | Frontend | US-003, US-004, US-005, US-006, US-007 |
| C13 | AdminUI | Frontend | US-002, US-009, US-010, US-013 |
| C14 | ConfigValidator | Infra | US-014 |
| C15 | HealthEndpoint | Infra | US-014 (ops) |
| C16 | PolicyNotice | Frontend | US-015 |

---

## C1 — AuthGateway

**Purpose**: จัดการ GitHub OAuth flow และ session lifecycle

**Technology**: NextAuth 4.24.15 (GitHub provider) + `@next-auth/prisma-adapter` 1.0.7

**Responsibilities**
- ตั้งค่า GitHub provider และ Prisma adapter
- สร้าง/ค้นหา `User` + `Account` + `Session` ผ่าน adapter
- เติม `role` และ `isActive` เข้า session object ผ่าน `session` callback (อ่านจาก DB ทุกครั้ง)
- ปฏิเสธ sign-in ถ้า `isActive = false` ผ่าน `signIn` callback
- บันทึก `LOGIN_SUCCESS` / `LOGIN_FAILURE` ผ่าน C11

**Exposes**
| Interface | Signature | ใช้โดย |
|---|---|---|
| NextAuth route handler | `GET|POST /api/auth/[...nextauth]` | Browser |
| `auth()` | `() => Promise<Session \| null>` | C2, Route handlers |

**Consumes**: Prisma client (via adapter), C11 AuditLogger

**Internal structure**
```
src/lib/auth/
├── options.ts        # NextAuthOptions: provider, adapter, callbacks
├── session.ts        # auth() helper — wraps getServerSession
└── callbacks.ts      # signIn / session callbacks (role + isActive injection)
src/app/api/auth/[...nextauth]/route.ts
```

**Key decisions**
1. **Database session (D3-9)** — revoke ได้ทันทีโดยลบ row (US-002). ต้องใช้ adapter จึงต้องมี `Account`/`Session`/`VerificationToken`
2. **อ่าน role จาก DB ใน session callback ทุกครั้ง ไม่ cache ใน token** — role change มีผลทันทีตาม US-002 แลกกับ 1 query ต่อ request (query #2 ใน data-model, hit PK index)
3. **`isActive` ตรวจทั้งใน `signIn` callback และ C2** — ปิดช่องที่ session เดิมยังใช้ได้หลัง admin ปิดบัญชี

**Error handling**
- OAuth error / user ปฏิเสธ authorization → redirect `/login?error={code}` พร้อมข้อความอ่านเข้าใจ ไม่เปิดเผยรายละเอียดภายใน (US-001)
- Adapter/DB error → log `error` level พร้อม requestId, ตอบ generic error page

---

## C2 — AuthorizationGuard

**Purpose**: บังคับ RBAC ระดับ route และ ownership ระดับ resource (D3-10 — defense in depth)

**Technology**: Next.js middleware + service-layer guard functions (TypeScript)

**Responsibilities**
- **ชั้น 1 (middleware)**: ตรวจว่ามี session และ role ผ่านเกณฑ์ของ path นั้น
- **ชั้น 2 (service guard)**: ตรวจว่า resource ที่ขอเป็นของ caller จริง
- Default-deny: path ที่ไม่อยู่ใน public allowlist ต้องมี session

**Exposes**
| Interface | Signature | ใช้โดย |
|---|---|---|
| `middleware` | Next.js middleware | ทุก request |
| `requireRole(session, roles)` | `(Session, Role[]) => void \| throws ForbiddenError` | C9, C10, C11, C13 |
| `requireOwnership(session, resourceUserId)` | `(Session, string) => void \| throws ForbiddenError` | C4 |
| `requireActive(session)` | `(Session) => void \| throws ForbiddenError` | ทุก service |

**Consumes**: C1 AuthGateway (`auth()`)

**Internal structure**
```
src/middleware.ts             # route-level: matcher + role check
src/lib/auth/guards.ts        # requireRole / requireOwnership / requireActive
src/lib/errors.ts             # ForbiddenError, UnauthorizedError, NotFoundError
```

**Route protection map**

| Path pattern | Minimum role | หมายเหตุ |
|---|---|---|
| `/login`, `/api/auth/*` | public | |
| `/api/health` | public | internal only ตอน deploy จริง |
| `/`, `/chat/*` | DEVELOPER | |
| `/api/chat/*`, `/api/conversations/*` | DEVELOPER | + ownership check ชั้น 2 |
| `/api/models` (GET) | DEVELOPER | อ่าน allowlist |
| `/admin/prompts`, `/api/system-prompts/*` | TECH_LEAD | |
| `/admin/models`, `/api/models` (PATCH) | ADMIN | |
| `/admin/users`, `/api/users/*` | ADMIN | |
| `/admin/audit`, `/api/audit/*` | ADMIN | |

**Key decisions**
1. **สองชั้นแยกหน้าที่ชัดเจน** — middleware ตอบเรื่อง "role นี้เข้า path นี้ได้ไหม", service guard ตอบ "resource นี้เป็นของคนนี้ไหม" middleware ไม่รู้จัก resource id จึงตรวจ ownership ไม่ได้ (US-011)
2. **`ForbiddenError` ไม่บอกว่า resource มีอยู่จริงหรือไม่** — ตอบ 403 เหมือนกันทั้งกรณีไม่มีสิทธิ์และไม่มี resource ป้องกัน enumeration (US-011)

**Error handling**: throw typed error → error boundary ที่ route handler แปลงเป็น 401/403/404 ตาม api-spec

---

## C3 — ChatOrchestrator

**Purpose**: ประสานงานทั้ง flow ของการส่งข้อความหนึ่งครั้ง ตั้งแต่ตรวจสอบจนถึง stream กลับ

**Technology**: TypeScript service + Web Streams API (SSE)

**Responsibilities**
- ตรวจสอบ input ด้วย Zod schema
- เรียก C8 สแกน sensitive data → บล็อกหรือรอ confirmation
- เรียก C7 ตรวจ rate limit
- เรียก C5 เลือก model
- เรียก C9 ดึง system prompts
- ประกอบ message array (system + history + attachment context + user message)
- เรียก C6 แบบ streaming แล้วส่งต่อเป็น SSE
- บันทึก assistant message ผ่าน C4 เมื่อ stream จบสมบูรณ์
- บันทึก audit ผ่าน C11 ทุกกรณี (สำเร็จ / rate limited / error / blocked)

**Exposes**
| Interface | Signature |
|---|---|
| `sendMessage(input)` | `(SendMessageInput) => ReadableStream<SSEEvent>` |

**Consumes**: C2, C4, C5, C6, C7, C8, C9, C11

**Internal structure**
```
src/lib/services/chat/
├── orchestrator.ts       # sendMessage — ลำดับการเรียกทั้งหมด
├── message-builder.ts    # ประกอบ system + history + attachment + user
├── sse.ts                # encode SSEEvent → text/event-stream
└── schemas.ts            # Zod: SendMessageInput
```

**ลำดับการทำงาน (สำคัญต่อความถูกต้อง)**
```
1. validate input (Zod)                    → 400 ถ้าไม่ผ่าน
2. requireActive + requireOwnership        → 401/403
3. scan sensitive data (C8)                → 409 ถ้าพบและยังไม่ confirm
4. check rate limit (C7)                   → 429 ถ้าเกิน
5. resolve model (C5)                      → 400 ถ้า model ไม่อยู่ใน allowlist
6. load system prompts (C9)
7. persist user message (C4)
8. stream จาก C6 → ส่ง SSE ทีละ chunk
9. persist assistant message (C4)          เมื่อ stream จบ
10. audit (C11)                            ทุกเส้นทาง รวมกรณี error
```

**Key decisions**
1. **สแกน sensitive data ก่อน rate limit** — ถ้าข้อความมี secret ต้องบล็อกทันที ไม่ควรเปลืองโควตาไปกับคำขอที่จะถูกปฏิเสธ (US-012)
2. **บันทึก assistant message หลัง stream จบเท่านั้น** — ถ้า stream ล้มกลางทาง จะไม่มีข้อความไม่สมบูรณ์ค้างใน DB
3. **audit เขียนใน `finally`** — ไม่ว่า flow จบแบบใด ต้องมีบันทึก (US-013)
4. **attachment content ไม่ persist** — ส่งเป็น context เท่านั้น เก็บแค่ชื่อไฟล์ (US-006)

**Error handling**
- ทุก error แปลงเป็น SSE event `{"type":"error","code":...,"message":...}` แล้วปิด stream อย่างสุภาพ
- ไม่ส่ง stack trace หรือ `OPENROUTER_API_KEY` ไปยัง client ไม่ว่ากรณีใด (US-003, US-014)

---

## C4 — ConversationService

**Purpose**: CRUD ของ conversation/message พร้อมบังคับ data isolation

**Technology**: TypeScript service + Prisma repository

**Responsibilities**
- สร้าง / list / อ่าน / ลบ conversation โดย scope ด้วย `userId` ทุกครั้ง
- เพิ่ม message เข้า conversation
- สร้าง title จากข้อความแรก (50 ตัวอักษร)
- อัปเดต `updatedAt` ของ conversation เมื่อมีข้อความใหม่

**Exposes**
| Interface | Signature |
|---|---|
| `list(userId)` | `(string) => Promise<ConversationSummary[]>` |
| `create(userId)` | `(string) => Promise<Conversation>` |
| `getWithMessages(userId, id)` | `(string, string) => Promise<ConversationDetail>` |
| `appendMessage(userId, convId, msg)` | `(...) => Promise<Message>` |
| `remove(userId, id)` | `(string, string) => Promise<void>` |

**Consumes**: Prisma client, C2 (`requireOwnership`)

**Internal structure**
```
src/lib/services/conversation/
├── service.ts
├── repository.ts     # Prisma queries — ทุก method รับ userId เป็น parameter แรก
└── schemas.ts
```

**Key decisions**
1. **`userId` เป็น parameter แรกของทุก repository method** — ทำให้การลืม scope เห็นชัดตอน review และตอน type-check (US-011)
2. **ไม่มี method ที่ query โดยไม่มี `userId`** — ไม่มีทางเรียกผิดโดยบังเอิญ
3. **`appendMessage` + อัปเดต `updatedAt` อยู่ใน transaction เดียว** — sidebar ordering ไม่หลุด

**Error handling**: `NotFoundError` เมื่อไม่พบ resource ในขอบเขตของ user → route handler แปลงเป็น 403 (ไม่ใช่ 404 เพื่อไม่เปิดเผยการมีอยู่)

---

## C5 — ModelRouter

**Purpose**: ตัดสินว่าคำขอนี้ควรไป model ไหน และจัดการ fallback

**Technology**: TypeScript service

**Responsibilities**
- ถ้า user เลือก model → ตรวจกับ allowlist (C10) แล้วใช้ตามนั้น
- ถ้าไม่เลือก → จำแนกว่าเป็นงาน code หรือไม่ แล้วเลือก model ตาม `ModelRole`
- สร้าง fallback chain จาก `fallbackOrder` สำหรับกรณี 429

**Exposes**
| Interface | Signature |
|---|---|
| `resolve(input)` | `(ResolveInput) => Promise<ResolvedRoute>` |

`ResolvedRoute = { primary: string; fallbacks: string[]; wasAutoRouted: boolean }`

**Consumes**: C10 ModelConfigService

**Internal structure**
```
src/lib/services/model-router/
├── router.ts
├── classifier.ts     # heuristic: code vs general
└── schemas.ts
```

**Classifier (heuristic — เจตนาให้เรียบง่ายและอธิบายได้)**

จัดเป็นงาน code เมื่อพบอย่างน้อยหนึ่งข้อ:
- มี fenced code block (```)
- มีไฟล์แนบที่นามสกุลเป็นโค้ด (`.ts`, `.js`, `.py`, `.sql`)
- ข้อความมีคำบ่งชี้ เช่น `refactor`, `unit test`, `generate`, `debug`, `stack trace`, `compile error`

**Key decisions**
1. **ใช้ heuristic ไม่ใช้ LLM จำแนก** — เรียก LLM เพื่อเลือก LLM จะเพิ่ม latency และกิน free tier quota เป็นสองเท่า สวนทาง NFR (US-008)
2. **Fallback chain มาจาก DB ไม่ hardcode** — admin ปรับลำดับได้โดยไม่ต้อง deploy (US-010)
3. **Retry เพียง 1 รอบต่อ model** ตาม US-008 — ป้องกัน retry storm ที่จะทำให้ยิ่งชน rate limit

**Error handling**: ถ้าทุก model ใน chain ถูก rate limit → โยน `AllModelsRateLimitedError` เพื่อให้ C3 คง input ของ user ไว้ (US-008)

---

## C6 — OpenRouterClient

**Purpose**: ชั้นเดียวที่คุยกับ OpenRouter — เป็นขอบเขตของ API key

**Technology**: `openai` 7.5.0 SDK ตั้ง `baseURL` เป็น OpenRouter (D3-4)

**Responsibilities**
- สร้าง client จาก `OPENROUTER_API_KEY` (server-only module)
- เรียก chat completion แบบ streaming
- ดึงรายการ model + pricing สำหรับ C10 ตรวจว่าเป็น free
- แปลง error ของ provider เป็น typed error ภายใน

**Exposes**
| Interface | Signature |
|---|---|
| `streamChat(params)` | `(StreamChatParams) => AsyncIterable<ChatChunk>` |
| `listModels()` | `() => Promise<OpenRouterModel[]>` |

**Consumes**: OpenRouter HTTPS API

**Internal structure**
```
src/lib/providers/openrouter/
├── client.ts         # 'server-only' import guard + singleton
├── stream.ts         # streamChat
├── models.ts         # listModels
├── errors.ts         # map HTTP → RateLimitError / ProviderError
└── types.ts
```

**Key decisions**
1. **OpenAI SDK แทน fetch ดิบ** — OpenRouter เป็น OpenAI-compatible จึงได้ typing และ stream parsing มาฟรี ลดโค้ดที่ต้องดูแลเอง (D3-4)
2. **`import 'server-only'` ที่หัวไฟล์ `client.ts`** — build จะพังทันทีถ้ามีใครเผลอ import จาก client component ทำให้กฎ "key ไม่ถึง browser" บังคับได้ด้วย compiler ไม่ใช่แค่ code review (US-003, US-014)
3. **client เดียวใช้ซ้ำ** — ลด overhead การสร้าง connection

**Error handling**

| HTTP จาก OpenRouter | Typed error | การจัดการโดย C3/C5 |
|---|---|---|
| 429 | `RateLimitError` | fallback ไป model ถัดไป (US-008) |
| 401 / 403 | `ProviderAuthError` | log `error`, ตอบ 502, **ไม่เปิดเผย key** |
| 5xx | `ProviderUnavailableError` | fallback หรือตอบ 502 |
| timeout (30s) | `ProviderTimeoutError` | ตอบ 504 |

---

## C7 — RateLimiter

**Purpose**: จำกัดคำขอต่อผู้ใช้ไม่ให้ชน free tier limit (D3-11)

**Technology**: in-memory token bucket (TypeScript, ไม่มี dependency ภายนอก)

**Responsibilities**
- token bucket ต่อ `userId`
- global concurrency cap สำหรับคำขอที่วิ่งไป OpenRouter พร้อมกัน
- คืนเวลาที่ควรลองใหม่

**Exposes**
| Interface | Signature |
|---|---|
| `check(userId)` | `(string) => RateLimitResult` |
| `acquireSlot()` | `() => Promise<Release>` |

`RateLimitResult = { allowed: boolean; retryAfterMs?: number }`

**Consumes**: —

**Internal structure**
```
src/lib/services/rate-limit/
├── token-bucket.ts
├── concurrency.ts
└── config.ts         # อ่านจาก env
```

**Configuration**

| Setting | Default | Env |
|---|---:|---|
| ต่อผู้ใช้ | 20 req / 5 นาที | `RATE_LIMIT_PER_USER`, `RATE_LIMIT_WINDOW_MS` |
| Global concurrency | 5 | `MAX_CONCURRENT_LLM_CALLS` |

**Key decisions**
1. **In-memory ตาม D3-11** — deployment เป็น single instance บน Docker Desktop จึงถูกต้องเชิงความหมาย และตัด Redis container ออกได้
2. **มี global concurrency cap ด้วย ไม่ใช่แค่ per-user** — free tier จำกัดที่ระดับ account ผู้ใช้ 5 คนยิงพร้อมกันก็ชนได้แม้แต่ละคนยังไม่เกินโควตาตัวเอง

**Known limitation**: counter หายเมื่อ container restart — ยอมรับใน workshop scale, ต้องย้ายไป Redis เมื่อ scale หลาย instance (บันทึกใน decisions-design.md § Validation Notes)

**Error handling**: ไม่ throw — คืน `{allowed:false, retryAfterMs}` ให้ C3 แปลงเป็น 429 + header `Retry-After`

---

## C8 — SensitiveDataScanner

**Purpose**: ตรวจ credentials/PII ก่อนส่งออกนอกองค์กร (US-012)

**Technology**: regex ruleset ใน service layer (D3-12) — ทำงานฝั่ง server เท่านั้น

**Responsibilities**
- สแกนข้อความและเนื้อหาไฟล์แนบ
- คืน **ประเภท** ของ pattern ที่พบ (ไม่คืนค่าที่พบ)
- ให้ C3 บล็อกหรือขอ confirmation

**Exposes**
| Interface | Signature |
|---|---|
| `scan(text)` | `(string) => ScanResult` |

`ScanResult = { clean: boolean; categories: DetectionCategory[] }`

**Consumes**: —

**Internal structure**
```
src/lib/services/sensitive-data/
├── scanner.ts
├── patterns.ts       # ruleset แยกไฟล์เพื่อเขียน property-based test ได้ตรง
└── types.ts
```

**Pattern categories**

| Category | ตรวจจับ |
|---|---|
| `API_KEY` | `sk-`, `ghp_`, `AKIA`, `AIza` และรูปแบบ token ทั่วไปที่มี entropy สูง |
| `PRIVATE_KEY` | header `-----BEGIN ... PRIVATE KEY-----` |
| `BEARER_TOKEN` | `Authorization: Bearer <token>` |
| `PASSWORD_ASSIGNMENT` | `password=`, `passwd:`, `DB_PASSWORD=` ที่มีค่าตามหลัง |
| `CONNECTION_STRING` | `postgres://user:pass@`, `mysql://...` ที่มี credential |
| `THAI_NATIONAL_ID` | 13 หลักที่ผ่าน checksum |
| `THAI_PHONE` | `0[689]xxxxxxxx` |

**Key decisions**
1. **ทำงานฝั่ง server เท่านั้น** — ถ้าตรวจฝั่ง client ผู้ใช้ยิง API ตรงก็ข้ามได้ (US-012)
2. **คืนเฉพาะ category ไม่คืนค่าที่ match** — ค่าที่ match คือ secret จริง ห้ามให้ไหลไปที่ log/audit (US-012, US-013)
3. **แยก `patterns.ts` ออกมา** — เป็นฟังก์ชันบริสุทธิ์ เขียน property-based test ได้ตรงตาม D3-15 (ดู correctness.md)
4. **Thai national ID ตรวจ checksum ไม่ใช่แค่นับหลัก** — ลด false positive จากเลข 13 หลักทั่วไป

**Error handling**: ไม่ throw — regex ที่ error ถูก log แล้วข้าม แต่ **fail-closed**: ถ้า scanner ทำงานไม่ได้เลย C3 ต้องบล็อกคำขอ ไม่ใช่ปล่อยผ่าน

---

## C9 — SystemPromptService

**Purpose**: จัดการ organization-level prompts (US-009)

**Technology**: TypeScript service + Prisma

**Responsibilities**: CRUD prompt, บังคับเพดาน 5 active, ประกอบเป็น system message เดียวตาม `priority`

**Exposes**
| Interface | Signature |
|---|---|
| `getActiveComposed()` | `() => Promise<string>` |
| `list()` | `() => Promise<SystemPrompt[]>` |
| `upsert(session, input)` | `(Session, PromptInput) => Promise<SystemPrompt>` |
| `setActive(session, id, active)` | `(...) => Promise<void>` |

**Consumes**: Prisma, C2 (`requireRole([ADMIN, TECH_LEAD])`), C11

**Internal structure**
```
src/lib/services/system-prompt/
├── service.ts
├── repository.ts
└── schemas.ts
```

**Key decisions**
1. **ตรวจเพดาน 5 ใน transaction** — ป้องกัน race ที่ทำให้ active เกิน 5 (US-009)
2. **ทุกการแก้ไขบันทึก `SYSTEM_PROMPT_UPDATED` + `updatedById`** — ตรวจสอบย้อนหลังได้ว่าใครเปลี่ยน (US-013)

**Error handling**: `ValidationError` เมื่อจะเกิน 5 → 422 พร้อมข้อความอธิบายเพดาน

---

## C10 — ModelConfigService

**Purpose**: ดูแล allowlist ของ free model (US-007, US-010)

**Technology**: TypeScript service + Prisma

**Responsibilities**
- คืนรายการ model ที่เปิดใช้งาน (สำหรับ UI และ C5)
- ตรวจว่า model id ที่ขอมาอยู่ใน allowlist และเปิดใช้งานอยู่
- toggle enable/disable, set default
- **ตรวจกับ OpenRouter ว่าราคาเป็นศูนย์** ก่อนอนุญาตให้ enable

**Exposes**
| Interface | Signature |
|---|---|
| `listEnabled()` | `() => Promise<ModelConfig[]>` |
| `assertAllowed(modelId)` | `(string) => Promise<ModelConfig>` |
| `getDefault()` | `() => Promise<ModelConfig>` |
| `getFallbackChain()` | `() => Promise<ModelConfig[]>` |
| `toggle(session, modelId, enabled)` | `(...) => Promise<void>` |
| `setDefault(session, modelId)` | `(...) => Promise<void>` |

**Consumes**: Prisma, C6 (`listModels`), C2 (`requireRole([ADMIN])`), C11

**Internal structure**
```
src/lib/services/model-config/
├── service.ts
├── repository.ts
└── schemas.ts
```

**Key decisions**
1. **Allowlist อยู่ใน DB ฝั่ง server** — client ส่ง model id อะไรมาก็ต้องผ่านการตรวจ ป้องกันการเรียก model ที่มีค่าใช้จ่าย (US-007, US-010)
2. **ตรวจ pricing กับ OpenRouter จริงก่อน enable** — ป้องกันการเปิด model ที่เสียเงินโดยไม่ตั้งใจ ซึ่งขัด constraint zero LLM cost (US-010)
3. **`setDefault` ใช้ transaction เคลียร์ default เดิม** — ไม่มีทางมี default สองตัว

**Error handling**: `ValidationError` (422) เมื่อ model ไม่ฟรี, `NotFoundError` เมื่อ model id ไม่อยู่ใน allowlist → C3 แปลงเป็น 400

---

## C11 — AuditLogger

**Purpose**: บันทึกเหตุการณ์ด้านความปลอดภัยและการใช้งาน (US-013)

**Technology**: TypeScript service + Prisma

**Responsibilities**
- เขียน `AuditLog` row
- อ่าน/กรอง/แบ่งหน้าให้ admin
- purge row เก่ากว่า 90 วัน

**Exposes**
| Interface | Signature |
|---|---|
| `record(entry)` | `(AuditEntry) => Promise<void>` |
| `query(session, filter)` | `(Session, AuditFilter) => Promise<Paginated<AuditLog>>` |
| `purgeOlderThan(days)` | `(number) => Promise<number>` |

**Consumes**: Prisma, C2 (`requireRole([ADMIN])` สำหรับ `query`)

**Internal structure**
```
src/lib/services/audit/
├── logger.ts
├── repository.ts
└── schemas.ts
```

**Key decisions**
1. **`record` ไม่ throw ออกไปข้างนอก** — audit ที่ล้มต้องไม่ทำให้ user flow ล้ม; log `error` ไว้แทน. แลกกับความเป็นไปได้ที่จะขาดบันทึกในกรณี DB ล่ม — ยอมรับสำหรับ workshop scale
2. **Schema ของ `AuditEntry` ไม่มี field สำหรับ content เลย** — ทำให้เก็บ prompt ไม่ได้แม้จะพยายาม (US-013)
3. **`userId` เป็น `ON DELETE SET NULL`** — บันทึกยังอยู่หลังลบ user ตามข้อกำหนด retention

**Error handling**: internal only — ไม่ propagate

---

## C12 — ChatUI

**Purpose**: หน้า chat ตาม `ui-mockup.html` (US-003, US-004, US-005, US-006, US-007)

**Technology**: Next.js 16 App Router + React 19 + Tailwind 4.3.3 + TanStack Query 5.102.3 + Zustand 5.0.15

**Responsibilities**
- Layout 3 ส่วน: sidebar (conversation list), main (message thread + composer), right panel (model + context)
- consume SSE stream แล้ว render ทีละ chunk
- render markdown + code block พร้อม syntax highlight และปุ่ม copy
- แนบไฟล์ + validate ขนาด/นามสกุลฝั่ง client (ตรวจซ้ำฝั่ง server)
- แสดง dialog เตือน sensitive data
- loading / empty / error / rate-limited states

**Consumes**: `/api/conversations`, `/api/chat`, `/api/models` (ผ่าน TanStack Query), Zustand store

**Internal structure**
```
src/app/(chat)/
├── layout.tsx
├── page.tsx
└── [conversationId]/page.tsx
src/components/chat/
├── Sidebar.tsx           ConversationList.tsx  NewChatButton.tsx
├── MessageThread.tsx     MessageBubble.tsx     CodeBlock.tsx
├── Composer.tsx          AttachmentPicker.tsx  SensitiveDataDialog.tsx
└── ContextPanel.tsx      ModelSelector.tsx
src/hooks/
├── useConversations.ts   useChatStream.ts      useModels.ts
src/stores/
└── chat-store.ts         # draft message, streaming state, selected model
```

**State split (D3-7)**

| ประเภท state | เครื่องมือ | ตัวอย่าง |
|---|---|---|
| Server state | TanStack Query | conversation list, messages, model list |
| Client state | Zustand | draft text, attachment ที่เลือก, streaming buffer, model ที่เลือก |

**Key decisions**
1. **แยก server/client state ชัด** — server state ได้ cache + revalidate ฟรี, client state ที่เปลี่ยนถี่ (streaming buffer) ไม่ไปกวน query cache
2. **Streaming buffer อยู่ใน Zustand ไม่ใช่ query cache** — chunk เข้ามาถี่มาก การเขียน query cache ทุก chunk จะ re-render ทั้ง tree
3. **Validate ไฟล์สองฝั่ง** — client ให้ feedback เร็ว, server เป็นด่านจริง (US-006)
4. **`prefers-reduced-motion` ถูกเคารพ** ในทุก transition ตาม design-system policy

**Error handling**: error boundary ต่อ route + toast สำหรับ error ชั่วคราว; rate limit แสดงข้อความพร้อมเวลานับถอยหลังจาก `Retry-After`

---

## C13 — AdminUI

**Purpose**: หน้าจัดการสำหรับ Admin/TechLead (US-002, US-009, US-010, US-013)

**Technology**: Next.js App Router + React 19 + Tailwind + TanStack Query

**Responsibilities**
- User list + เปลี่ยน role + ปิดบัญชี + revoke session (ADMIN)
- Model allowlist: toggle, set default, ดู context window (ADMIN)
- System prompt editor พร้อมตัวนับ active/5 (TECH_LEAD+)
- Audit log viewer: sort, filter, pagination 50/หน้า (ADMIN)

**Consumes**: `/api/users/*`, `/api/models`, `/api/system-prompts/*`, `/api/audit`

**Internal structure**
```
src/app/(admin)/admin/
├── layout.tsx          # role gate ชั้น UI (ชั้นจริงอยู่ที่ middleware)
├── users/page.tsx      models/page.tsx
├── prompts/page.tsx    audit/page.tsx
src/components/admin/
├── UserTable.tsx       RoleSelect.tsx        RevokeSessionButton.tsx
├── ModelTable.tsx      ModelToggle.tsx
├── PromptEditor.tsx    PromptList.tsx
└── AuditTable.tsx      AuditFilters.tsx
```

**Key decisions**
1. **UI role gate เป็นเพียง UX** — การบังคับจริงอยู่ที่ middleware + service guard เสมอ ซ่อนปุ่มไม่ใช่มาตรการความปลอดภัย (US-002)
2. **Audit table เป็น read-only ไม่มี export ใน MVP** — export ต้องคิดเรื่อง PDPA เพิ่ม จึงเลื่อนออกไป

**Error handling**: 403 จาก API → แสดงหน้า "Access Denied" ไม่ redirect วนซ้ำ

---

## C14 — ConfigValidator

**Purpose**: fail fast เมื่อ config ไม่ครบ (US-014)

**Technology**: Zod schema ตรวจ `process.env` ตอน module init

**Responsibilities**
- ตรวจว่ามี env ที่จำเป็นครบและรูปแบบถูกต้อง
- exit(1) พร้อมชื่อ variable ที่ขาด **โดยไม่พิมพ์ค่า**
- export config object ที่ typed ให้ทุก component ใช้

**Exposes**: `env` (typed, immutable)

**Internal structure**
```
src/lib/config/
├── env.ts        # Zod schema + parse + freeze
└── index.ts
```

**Key decisions**
1. **ตรวจตอน import ครั้งแรก ไม่ใช่ตอนใช้งาน** — พังตอน boot ดีกว่าพังตอนผู้ใช้กดส่งข้อความ
2. **ข้อความ error บอกแค่ชื่อ variable** — ไม่พิมพ์ค่าที่ผิด เพราะค่านั้นอาจเป็น secret บางส่วน (US-014)

**Error handling**: throw ตอน boot → container ไม่ขึ้น → เห็นใน `docker compose logs` ทันที

---

## C15 — HealthEndpoint

**Purpose**: liveness + readiness สำหรับ Docker healthcheck (D3-19)

**Technology**: Next.js Route Handler

**Exposes**: `GET /api/health`

**Consumes**: Prisma (`SELECT 1`)

**Internal structure**: `src/app/api/health/route.ts`

**Key decisions**
1. **ตรวจแค่ PostgreSQL** — Redis ถูกตัดออกตาม D3-11 จึงไม่มีอะไรให้ตรวจเพิ่ม
2. **ไม่ตรวจ OpenRouter** — เป็น dependency ภายนอกที่ล่มได้โดยที่แอปยังให้บริการหน้าอื่นได้ ถ้าใส่จะทำให้ container ถูก restart โดยไม่จำเป็น

**Error handling**: DB ไม่ตอบภายใน 2s → 503 พร้อม `{"status":"not_ready","failures":["database"]}`

---

## C16 — PolicyNotice

**Purpose**: แจ้งนโยบายข้อมูลและบังคับ acknowledgement (US-015)

**Technology**: React component + Zustand persist (localStorage) + server-side flag

**Responsibilities**
- แสดง notice ถาวรที่ footer ของหน้า chat
- บังคับ acknowledge ครั้งแรกก่อนส่งข้อความได้

**Consumes**: `/api/users/me/acknowledge-policy`

**Internal structure**
```
src/components/policy/
├── PolicyFooter.tsx
└── PolicyAcknowledgeDialog.tsx
```

**Key decisions**
1. **เก็บสถานะ acknowledge ที่ฝั่ง server (`User.metadata`) ไม่ใช่แค่ localStorage** — ล้าง browser แล้วต้องยังจำได้ ตาม US-015 ที่กำหนดว่าต้อง acknowledge ก่อนส่งข้อความแรก
2. **Footer notice เป็น static text** — ไม่ต้องเรียก API เพิ่ม

---

## Component Interactions

```
                          ┌──────────────┐   ┌──────────────┐
                  Browser │   C12 ChatUI │   │  C13 AdminUI │
                          └──────┬───────┘   └──────┬───────┘
                                 │ HTTP + SSE       │ HTTP
    ═════════════════════════════╪══════════════════╪══════════════════
                                 ▼                  ▼
                          ┌──────────────────────────────────┐
                          │  Next.js Route Handlers / Actions│
                          └──────┬───────────────────┬───────┘
                                 │                   │
                    ┌────────────▼─────────┐   ┌─────▼──────────────┐
                    │  C2 AuthorizationGuard│◀──│  C1 AuthGateway    │
                    │  (middleware + guards)│   │  (NextAuth+adapter)│
                    └────────────┬─────────┘   └─────┬──────────────┘
                                 │                   │
                                 ▼                   │
                    ┌────────────────────────┐       │
                    │  C3 ChatOrchestrator   │       │
                    └──┬───┬───┬───┬───┬─────┘       │
          ┌────────────┘   │   │   │   └─────────┐   │
          ▼                ▼   ▼   ▼             ▼   │
   ┌──────────────┐  ┌────────┐ ┌──────────┐ ┌──────────────┐
   │C8 Sensitive  │  │C7 Rate │ │C9 System │ │C4 Conversa-  │
   │  DataScanner │  │ Limiter│ │  Prompt  │ │  tionService │
   └──────────────┘  └────────┘ └────┬─────┘ └──────┬───────┘
          │                          │              │
          ▼                          ▼              ▼
   ┌──────────────┐           ┌──────────────────────────────┐
   │C5 ModelRouter│──────────▶│         Prisma Client        │
   └──────┬───────┘           └──────────────┬───────────────┘
          │                                  │
          ▼                                  ▼
   ┌──────────────────┐              ┌──────────────┐
   │C10 ModelConfig   │─────────────▶│ PostgreSQL   │◀── C15 Health
   │      Service     │              └──────────────┘
   └──────┬───────────┘                     ▲
          │                                 │
          ▼                          ┌──────────────┐
   ┌──────────────────┐              │C11 Audit     │
   │C6 OpenRouterClient│             │   Logger     │
   │  ⚠ API key boundary│            └──────────────┘
   └──────┬───────────┘
          │ HTTPS
    ══════╪══════════════════════════════════════════════════
          ▼
   ┌──────────────────┐        ┌──────────────────┐
   │  OpenRouter API  │        │   GitHub OAuth   │◀── C1
   │  (free models)   │        └──────────────────┘
   └──────────────────┘

   C14 ConfigValidator ── รันตอน boot, ทุก component อ่าน env จากที่นี่
   C16 PolicyNotice ──── ฝังใน C12
```

**ตรวจ cycle**: dependency ทั้งหมดไหลลงทางเดียว (UI → Route → Service → Repository/Provider) C11 AuditLogger ถูกเรียกจากหลาย service แต่ตัวมันไม่เรียก service ใดกลับ → **ไม่มี cycle**

---

## Data Flow — ส่งข้อความหนึ่งครั้ง (US-003)

```
1. ผู้ใช้พิมพ์ + กด send
      C12 ChatUI ── POST /api/chat (message, conversationId, modelId?, attachment?, confirmed?)
                    ↓
2. middleware (C2) ตรวจ session + role                          ✗ → 401/403
                    ↓
3. C3 validate ด้วย Zod                                          ✗ → 400
                    ↓
4. C2.requireOwnership(session, conversation.userId)             ✗ → 403
                    ↓
5. C8.scan(message + attachment)
      พบ sensitive และ confirmed=false → 409 + categories
      C12 แสดง SensitiveDataDialog → ผู้ใช้ยืนยัน → ยิงซ้ำ confirmed=true
      C11.record(SENSITIVE_DATA_OVERRIDE, category เท่านั้น)
                    ↓
6. C7.check(userId) + acquireSlot()                              ✗ → 429 + Retry-After
                    ↓
7. C5.resolve() ── C10.assertAllowed() หรือ classifier + fallback chain
                    ↓
8. C9.getActiveComposed() → system message
                    ↓
9. C4.appendMessage(role=USER)
                    ↓
10. C6.streamChat() ──HTTPS──▶ OpenRouter
       429 → C5 fallback ไป model ถัดไป (1 รอบ)
       ทุกตัวถูก limit → error SSE, คง input ไว้
                    ↓
11. chunk ทยอยกลับ → C3 encode SSE → C12 render ทีละ chunk
                    ↓
12. stream จบ → C4.appendMessage(role=ASSISTANT, tokens, latency)
                    ↓
13. finally: C11.record(AI_INTERACTION, outcome, tokens — ไม่มี content)
                    ↓
14. C12 invalidate conversation query → sidebar เรียงใหม่
```

---

## Traceability

| Story | Components |
|-------|-----------|
| US-001 | C1, C14 |
| US-002 | C1, C2, C13, C11 |
| US-003 | C3, C6, C12, C2 |
| US-004 | C4, C12 |
| US-005 | C12 |
| US-006 | C3, C12, C8 |
| US-007 | C5, C10, C12 |
| US-008 | C5, C6, C7 |
| US-009 | C9, C13, C3 |
| US-010 | C10, C13, C6 |
| US-011 | C2, C4 |
| US-012 | C8, C3, C11 |
| US-013 | C11, C13 |
| US-014 | C14, C6, C1 |
| US-015 | C16, C12 |

**Component ที่ไม่ผูกกับ story โดยตรง**: C15 HealthEndpoint — เป็น infrastructure ที่จำเป็นต่อ Docker healthcheck ตาม D3-19 (สนับสนุน US-014 ในแง่ operational readiness)
