# Integration

## Overview

ระบบมี external integration **2 ตัว** และไม่มี inter-unit communication (single service ตาม D3-2)

| Integration | Type | Auth | ใช้โดย |
|---|---|---|---|
| OpenRouter API | REST (OpenAI-compatible) + SSE | Bearer API key (server-only) | C6 OpenRouterClient |
| GitHub OAuth | OAuth 2.0 Authorization Code | Client ID + Secret | C1 AuthGateway |

หลักการ: ทั้งสอง integration ถูกห่อไว้ใน component เดียวต่อหนึ่ง integration — ไม่มี component อื่นเรียก external API ตรง ทำให้ retry/timeout/error mapping อยู่ที่เดียวและ mock ได้ง่ายตอนทดสอบ

---

## OpenRouter API

**Purpose**: เรียก LLM free-tier models สำหรับตอบ chat (US-003, US-007, US-008) และตรวจ pricing ตอน admin enable model (US-010)

**Type**: REST, OpenAI-compatible → ใช้ `openai` 7.5.0 SDK โดยตั้ง `baseURL`

**Base URL**: `https://openrouter.ai/api/v1`

**Auth**: `Authorization: Bearer ${OPENROUTER_API_KEY}` — key อ่านจาก env ฝั่ง server เท่านั้น (US-014)

### Key endpoints

| Endpoint | Method | ใช้ทำอะไร | Story |
|---|---|---|---|
| `/chat/completions` | POST | ส่ง prompt แบบ `stream: true` | US-003, US-008 |
| `/models` | GET | ดึงรายการ model + pricing เพื่อยืนยันว่าเป็น free | US-010 |

### Request shape (`/chat/completions`)

```json
{
  "model": "z-ai/glm-5.2:free",
  "messages": [
    { "role": "system", "content": "<composed system prompts จาก C9>" },
    { "role": "user", "content": "<history message>" },
    { "role": "assistant", "content": "<history message>" },
    { "role": "user", "content": "<message ใหม่ + attachment context>" }
  ],
  "stream": true,
  "max_tokens": 4096
}
```

**Recommended headers** (OpenRouter ใช้จัดอันดับ/ระบุ app — ไม่บังคับ)

| Header | ค่า |
|---|---|
| `HTTP-Referer` | `${APP_URL}` |
| `X-Title` | `AGS AI Developer Assistant` |

### Response handling

- Streaming: SDK คืน async iterable ของ chunk → C6 map เป็น `ChatChunk` → C3 encode เป็น SSE ตาม api-spec
- Token usage: อ่านจาก chunk สุดท้าย (OpenRouter ส่ง `usage` ในตอนท้ายเมื่อเปิด stream) → บันทึกลง `Message` และ `AuditLog`
- ถ้าไม่ได้ `usage` มา → บันทึก `null` ไม่ประมาณค่าเอง (จะทำให้ audit ผิด)

### Error handling

| สถานการณ์ | HTTP | Typed error | การจัดการ |
|---|---:|---|---|
| เกิน free tier rate limit | 429 | `RateLimitError` | fallback ไป model ถัดไปใน chain **1 รอบ** (US-008); ถ้าหมด chain → SSE error + คง input ของ user |
| API key ผิด/หมดอายุ | 401, 403 | `ProviderAuthError` | log `error` + requestId, ตอบ `502 PROVIDER_ERROR` — **ห้ามใส่ key หรือ hint ของ key ใน response/log** |
| model ไม่มีอยู่ / ถูกถอด | 404 | `ModelUnavailableError` | fallback ไป model ถัดไป + แจ้ง admin ผ่าน log ว่า allowlist ล้าสมัย |
| provider ล่ม | 5xx | `ProviderUnavailableError` | fallback; ถ้าหมด chain → `502` |
| ไม่ตอบใน 30s | — | `ProviderTimeoutError` | ยกเลิกด้วย `AbortController` → `504 PROVIDER_TIMEOUT` |
| stream ขาดกลางทาง | — | `StreamInterruptedError` | ส่ง SSE `error`, **ไม่บันทึก** assistant message ที่ไม่สมบูรณ์ |

**Timeout & retry policy**

| Setting | ค่า | เหตุผล |
|---|---:|---|
| Connect timeout | 10s | |
| Total request timeout | 30s | สอดคล้อง P95 ≤ 15s target ที่ตั้งไว้แบบ workshop scale พร้อมเผื่อ queue |
| Retry ต่อ model | 1 | ป้องกัน retry storm ที่จะยิ่งชน rate limit (US-008) |
| Retry backoff | ไม่มี — เปลี่ยน model ทันที | free tier limit เป็นแบบต่อ model การรอไม่ช่วย |

**สิ่งที่ตั้งใจไม่ทำ**: ไม่มี circuit breaker ใน MVP — fallback chain ทำหน้าที่คล้ายกันแล้ว และ single instance ที่ traffic ต่ำยังไม่คุ้มกับความซับซ้อน

### Fallback chain

```
resolve model (C5)
    ├─ user เลือกเอง → ใช้ตัวนั้น, fallback = ตัวที่เหลือเรียงตาม fallbackOrder
    └─ auto-route     → classifier เลือกตาม ModelRole, fallback = ที่เหลือ

ยิง primary ──429/404/5xx──▶ ยิง fallback[0] ──429──▶ ยิง fallback[1] ──429──▶ AllModelsRateLimitedError
     │                              │                        │
   สำเร็จ                        สำเร็จ                   สำเร็จ
     └──────────────────────────────┴────────────────────────┘
                          ↓
              บันทึก modelUsed ที่ใช้จริง (ไม่ใช่ที่ขอมา)
```

---

## GitHub OAuth

**Purpose**: authentication (US-001)

**Type**: OAuth 2.0 Authorization Code flow — จัดการโดย NextAuth GitHub provider

**Auth**: `GITHUB_ID` + `GITHUB_SECRET` จาก GitHub OAuth App

### Endpoints ที่ NextAuth เรียก

| Endpoint | หน้าที่ |
|---|---|
| `https://github.com/login/oauth/authorize` | redirect ผู้ใช้ไปขออนุญาต |
| `https://github.com/login/oauth/access_token` | แลก code เป็น access token |
| `https://api.github.com/user` | ดึง profile (id, login, name, avatar) |
| `https://api.github.com/user/emails` | ดึง email (ต้องมี scope `user:email`) |

### Configuration

| Setting | ค่า |
|---|---|
| Scope | `read:user user:email` |
| Callback URL | `${APP_URL}/api/auth/callback/github` |
| Callback (workshop) | `http://localhost:3000/api/auth/callback/github` |

### Setup ที่ต้องทำก่อนรัน (US-001, Add-on B8)

1. สร้าง OAuth App ที่ GitHub → Settings → Developer settings → OAuth Apps
2. Homepage URL: `http://localhost:3000`
3. Authorization callback URL: `http://localhost:3000/api/auth/callback/github`
4. คัดลอก Client ID → `GITHUB_ID`, generate Client Secret → `GITHUB_SECRET`
5. ตั้ง `BOOTSTRAP_ADMIN_EMAIL` เป็น email ที่ตั้งเป็น **public email** ใน GitHub account ของ admin

> ⚠️ ถ้า email ใน GitHub ไม่ตรงกับ `BOOTSTRAP_ADMIN_EMAIL` ผู้ใช้จะได้ role `DEVELOPER` แทน `ADMIN` เพราะ adapter จับคู่ user ด้วย email

### Error handling

| สถานการณ์ | การจัดการ |
|---|---|
| ผู้ใช้ปฏิเสธ authorization | redirect `/login?error=AccessDenied` + ข้อความอ่านเข้าใจ (US-001) |
| `state` mismatch / CSRF | NextAuth ปฏิเสธเอง → `/login?error=OAuthCallback` |
| GitHub API ล่ม | `/login?error=OAuthSignin` + log `error` |
| `isActive = false` | `signIn` callback คืน false → `/login?error=AccountDisabled` (US-002) |
| Email ไม่ public | ได้ email จาก `/user/emails` ด้วย scope `user:email`; ถ้ายังไม่ได้ → สร้าง user โดย `email = null` และ bootstrap admin matching จะไม่ทำงาน — log warning |

**Token storage**: access/refresh token เก็บใน `Account` table เท่านั้น ไม่ส่งเข้า session object ที่ client เห็น (US-014)

---

## Inter-unit Communication

**ไม่มี** — D3-2 เลือก single Next.js service ทุก component อยู่ใน process เดียว เรียกกันด้วย function call ตรง ไม่มี network hop ภายใน ไม่มี message queue ไม่มี domain event bus

การสื่อสารระหว่างชั้นถูกควบคุมด้วย dependency rule ใน components.md (UI → Route → Service → Repository/Provider) ไม่ใช่ด้วย infrastructure

> เมื่อใดที่ต้องแยก service (เช่น AI layer เป็น Python ตามที่ requirements เดิมเสนอ) จุดที่ควรตัดคือขอบเขตของ C6 OpenRouterClient เพราะเป็น component เดียวที่คุยกับภายนอกและไม่มี state ร่วมกับตัวอื่น

---

## Integration Testing Strategy

| Integration | วิธีทดสอบ | เครื่องมือ |
|---|---|---|
| OpenRouter | **Mock ที่ระดับ HTTP** ด้วย MSW — intercept `POST /chat/completions` แล้วคืน SSE fixture | MSW + Vitest |
| OpenRouter (streaming) | fixture เป็น chunk sequence จริงที่บันทึกไว้ — ทดสอบ parser และ SSE re-encode | Vitest |
| OpenRouter (error paths) | mock ตอบ 429 / 401 / 5xx / timeout → ยืนยัน fallback chain และ error mapping | MSW + Vitest |
| GitHub OAuth | **ไม่ทดสอบ flow จริง** — mock `auth()` ให้คืน session ที่กำหนด role ได้ | Vitest mock |
| GitHub OAuth (E2E) | ใช้ session cookie ที่ seed ไว้ล่วงหน้า ข้าม OAuth redirect | Playwright storageState |
| PostgreSQL | ใช้ DB จริงใน container แยกสำหรับ test (`ags_chat_test`) + migrate + truncate ระหว่าง test | Vitest + Prisma |

**Contract testing**: ไม่ทำ — OpenRouter เป็น OpenAI-compatible API ที่ SDK จัดการ contract อยู่แล้ว การเขียน contract test เองไม่คุ้มใน MVP scale

**สิ่งที่ต้องระวังตอน mock**: fixture ของ OpenRouter ต้องรวมกรณีที่ `usage` **ไม่มา** ด้วย เพราะโค้ดต้องบันทึก `null` ไม่ประมาณค่า (ดู Response handling)

---

## Traceability

| Integration concern | Design artifact |
|---|---|
| OpenRouter client wrapper | components.md § C6 |
| Fallback chain logic | components.md § C5, data-model.md § ModelConfig |
| API key boundary | components.md § C6 (key decision 2), api-spec.md § Error Format |
| GitHub OAuth callbacks | components.md § C1 |
| Token storage | data-model.md § Account |
| Readiness check targets | operations.md § Health |
| Env variables | implementation.md § Development Setup |
