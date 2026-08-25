# API Specification

## Overview
- **API style**: REST (D3) + Server-Sent Events สำหรับ chat streaming (D3-3)
- **Base URL**: `http://localhost:3000/api` (workshop) — production TBD
- **Auth method**: session cookie ที่ NextAuth ออกให้ (database-backed session, D3-9)
- **Implementation**: Next.js Route Handlers ใน `src/app/api/`

---

## Conventions

| หัวข้อ | กติกา |
|---|---|
| Content type | `application/json` ทุก endpoint ยกเว้น `/api/chat` ที่ตอบ `text/event-stream` |
| Auth | session cookie `HttpOnly; Secure; SameSite=Lax` — ไม่มี bearer token ให้ client |
| Pagination | query `?page=1&pageSize=50` — `pageSize` สูงสุด 100, default 50 |
| Sorting | query `?sort=createdAt&order=desc` — whitelist field ต่อ endpoint |
| Filtering | query param ตรงตามชื่อ field เช่น `?userId=...&eventType=...` |
| Rate limit | ตอบ `429` + header `Retry-After` (วินาที) |
| Request id | ทุก response มี header `X-Request-Id` — ใช้ตรงกับ log (ดู operations.md) |
| Versioning | ไม่มี version prefix ใน MVP — เพิ่ม `/api/v2` เมื่อมี breaking change |
| Timestamps | ISO 8601 UTC (`2026-08-25T08:30:00.000Z`) |

---

## Error Format

ทุก error ตอบด้วยรูปแบบเดียวกัน:

```json
{
  "error": {
    "code": "FORBIDDEN",
    "message": "คุณไม่มีสิทธิ์เข้าถึงรายการนี้",
    "details": null,
    "requestId": "01JBQ8Z3K7X9M2N4P6R8T0V2W4"
  }
}
```

| Field | คำอธิบาย |
|---|---|
| `code` | รหัสที่เครื่องอ่านได้ (SCREAMING_SNAKE) |
| `message` | ข้อความสำหรับผู้ใช้ ภาษาไทย ไม่เปิดเผยรายละเอียดภายใน |
| `details` | ข้อมูลเพิ่มเติม เช่น field ที่ validate ไม่ผ่าน (null ถ้าไม่มี) |
| `requestId` | ตรงกับ `X-Request-Id` และ log entry |

### Error codes

| HTTP | code | เมื่อไหร่ |
|---:|---|---|
| 400 | `VALIDATION_FAILED` | Zod validate ไม่ผ่าน — `details` มี field errors |
| 400 | `MODEL_NOT_ALLOWED` | model id ไม่อยู่ใน allowlist หรือถูก disable (US-007) |
| 401 | `UNAUTHENTICATED` | ไม่มี session หรือ session หมดอายุ |
| 403 | `FORBIDDEN` | role ไม่พอ หรือไม่ใช่เจ้าของ resource (US-002, US-011) |
| 404 | `NOT_FOUND` | endpoint ไม่มีอยู่ (ไม่ใช้กับ resource ที่ไม่มีสิทธิ์ — ใช้ 403) |
| 409 | `SENSITIVE_DATA_DETECTED` | พบ pattern และยังไม่ confirm (US-012) |
| 413 | `PAYLOAD_TOO_LARGE` | ไฟล์เกิน 1MB หรือ prompt เกิน context window (US-006) |
| 415 | `UNSUPPORTED_FILE_TYPE` | นามสกุลไฟล์ไม่อยู่ใน allowlist (US-006) |
| 422 | `BUSINESS_RULE_VIOLATION` | เช่น active prompt จะเกิน 5, จะ enable model ที่ไม่ฟรี |
| 429 | `RATE_LIMITED` | เกินโควตาต่อผู้ใช้ หรือ concurrency เต็ม (US-008) |
| 502 | `PROVIDER_ERROR` | OpenRouter ตอบ error ที่ไม่ใช่ 429 |
| 503 | `NOT_READY` | health check ไม่ผ่าน |
| 504 | `PROVIDER_TIMEOUT` | OpenRouter ไม่ตอบใน 30s |
| 500 | `INTERNAL_ERROR` | ที่เหลือ — ไม่มีรายละเอียดใน response |

> **กติกาสำคัญ**: ไม่มี error response ใดที่มี stack trace, ค่า secret, หรือค่าที่ scanner ตรวจพบ (US-012, US-014)

---

## Endpoints

### Authentication

#### `GET|POST /api/auth/[...nextauth]`

จัดการโดย NextAuth ทั้งหมด — routes ที่ใช้งานจริง:

| Route | Method | หน้าที่ |
|---|---|---|
| `/api/auth/signin` | GET | หน้า sign-in (redirect ไป GitHub) |
| `/api/auth/callback/github` | GET | OAuth callback — สร้าง User/Account/Session |
| `/api/auth/signout` | POST | ลบ session row |
| `/api/auth/session` | GET | คืน session ปัจจุบัน |

**Auth**: public  
**Source**: US-001

**`GET /api/auth/session` response**
```json
{
  "user": {
    "id": "clx1a2b3c4d5e6f7g8h9",
    "name": "Somchai P.",
    "email": "somchai@ags.local",
    "image": "https://avatars.githubusercontent.com/u/12345",
    "role": "DEVELOPER",
    "isActive": true,
    "policyAcknowledgedAt": "2026-08-25T08:00:00.000Z"
  },
  "expires": "2026-09-24T08:00:00.000Z"
}
```

ถ้าไม่มี session → `200` กับ body `{}` (พฤติกรรมของ NextAuth ไม่ใช่ 401)

---

### Chat

#### `POST /api/chat`

ส่งข้อความและรับคำตอบแบบ streaming

**Auth**: DEVELOPER+  
**Response type**: `text/event-stream`  
**Source**: US-003, US-006, US-008, US-012

**Request**
```json
{
  "conversationId": "clx9z8y7x6w5v4u3t2s1",
  "message": "ช่วย generate NestJS controller จาก OpenAPI spec ที่แนบให้",
  "modelId": "z-ai/glm-5.2:free",
  "attachment": {
    "name": "openapi-spec.yaml",
    "content": "openapi: 3.1.0\npaths:\n  /orders:\n    post: ..."
  },
  "confirmedSensitive": false
}
```

| Field | Type | Required | หมายเหตุ |
|---|---|:---:|---|
| `conversationId` | string (cuid) | ✅ | ต้องเป็นของ caller |
| `message` | string 1–32000 | ✅ | |
| `modelId` | string | — | null = auto-routing (US-008) |
| `attachment` | object | — | `content` ≤ 1MB, นามสกุลตาม allowlist |
| `confirmedSensitive` | boolean | — | default false; true = ผู้ใช้ยืนยันหลังเห็น warning |

**SSE event types**

| event | data | เมื่อไหร่ |
|---|---|---|
| `meta` | `{"model":"z-ai/glm-5.2:free","wasAutoRouted":false,"messageId":"..."}` | ก่อน chunk แรก |
| `chunk` | `{"delta":"export class Orders"}` | ทุก token batch |
| `done` | `{"messageId":"...","promptTokens":1240,"completionTokens":380,"latencyMs":4210}` | stream จบสมบูรณ์ |
| `error` | `{"code":"RATE_LIMITED","message":"...","retryAfterMs":45000}` | error กลางทาง |

**ตัวอย่าง stream**
```
event: meta
data: {"model":"z-ai/glm-5.2:free","wasAutoRouted":false,"messageId":"clxaaa111"}

event: chunk
data: {"delta":"import { Controller"}

event: chunk
data: {"delta":", Post } from '@nestjs/common';"}

event: done
data: {"messageId":"clxaaa111","promptTokens":1240,"completionTokens":380,"latencyMs":4210}
```

**Errors ที่ตอบเป็น JSON ก่อนเปิด stream**: 400, 401, 403, 409, 413, 415, 429  
**Errors ที่ตอบเป็น SSE `error` event**: 502, 504, และ rate limit ที่เกิดกลาง fallback chain

**409 response (พบ sensitive data)**
```json
{
  "error": {
    "code": "SENSITIVE_DATA_DETECTED",
    "message": "พบข้อมูลที่อาจเป็นความลับในข้อความของคุณ",
    "details": { "categories": ["API_KEY", "CONNECTION_STRING"] },
    "requestId": "01JBQ8Z3K7X9M2N4P6R8T0V2W4"
  }
}
```

> `details.categories` มีเฉพาะ **ประเภท** ไม่มีค่าที่ตรวจพบ (US-012)

---

### Conversations

#### `GET /api/conversations`

**Auth**: DEVELOPER+ | **Source**: US-004, US-011

Query: `?page=1&pageSize=50`

```json
{
  "data": [
    {
      "id": "clx9z8y7x6w5v4u3t2s1",
      "title": "NestJS API generate จาก OpenAPI spec",
      "modelId": "z-ai/glm-5.2:free",
      "messageCount": 6,
      "updatedAt": "2026-08-25T08:32:00.000Z"
    }
  ],
  "meta": { "page": 1, "pageSize": 50, "total": 12, "totalPages": 1 }
}
```

คืนเฉพาะ conversation ของ caller — server บังคับ scope ไม่รับ `userId` จาก client (US-011)

---

#### `POST /api/conversations`

**Auth**: DEVELOPER+ | **Source**: US-004

Request: ไม่มี body

`201`
```json
{
  "data": {
    "id": "clxnew111222333444",
    "title": "New Chat",
    "modelId": null,
    "createdAt": "2026-08-25T09:00:00.000Z",
    "updatedAt": "2026-08-25T09:00:00.000Z"
  }
}
```

---

#### `GET /api/conversations/{id}`

**Auth**: DEVELOPER+ (owner) | **Source**: US-004, US-011

```json
{
  "data": {
    "id": "clx9z8y7x6w5v4u3t2s1",
    "title": "NestJS API generate จาก OpenAPI spec",
    "modelId": "z-ai/glm-5.2:free",
    "messages": [
      {
        "id": "clxm001",
        "role": "USER",
        "content": "ช่วย generate NestJS controller...",
        "attachmentName": "openapi-spec.yaml",
        "createdAt": "2026-08-25T08:32:00.000Z"
      },
      {
        "id": "clxm002",
        "role": "ASSISTANT",
        "content": "ได้เลยครับ นี่คือ controller...",
        "modelUsed": "z-ai/glm-5.2:free",
        "promptTokens": 1240,
        "completionTokens": 380,
        "latencyMs": 4210,
        "createdAt": "2026-08-25T08:32:04.000Z"
      }
    ]
  }
}
```

**Errors**: `403 FORBIDDEN` เมื่อไม่ใช่เจ้าของ — ตอบเหมือนกันทั้งกรณี id ไม่มีอยู่จริง เพื่อไม่เปิดเผยการมีอยู่ (US-011)

---

#### `DELETE /api/conversations/{id}`

**Auth**: DEVELOPER+ (owner) | **Source**: US-004, US-011

`204` ไม่มี body. Cascade ลบ messages ทั้งหมด

---

### Models

#### `GET /api/models`

**Auth**: DEVELOPER+ | **Source**: US-007

```json
{
  "data": [
    {
      "modelId": "minimax/minimax-m3:free",
      "displayName": "MiniMax M3 (free)",
      "role": "GENERAL",
      "contextWindow": 1000000,
      "isDefault": true,
      "isEnabled": true
    },
    {
      "modelId": "z-ai/glm-5.2:free",
      "displayName": "GLM 5.2 (free)",
      "role": "CODE",
      "contextWindow": 256000,
      "isDefault": false,
      "isEnabled": true
    }
  ]
}
```

คืนเฉพาะ `isEnabled = true` สำหรับ role DEVELOPER

---

#### `PATCH /api/models/{modelId}`

**Auth**: ADMIN | **Source**: US-010

```json
{ "isEnabled": true, "isDefault": false, "fallbackOrder": 2 }
```

`200` คืน `ModelConfig` ที่อัปเดตแล้ว

**Errors**
- `422 BUSINESS_RULE_VIOLATION` — model นี้ราคาไม่เป็นศูนย์ตาม OpenRouter models API (US-010)
- `403 FORBIDDEN` — ไม่ใช่ ADMIN

บันทึก audit `MODEL_TOGGLED` หรือ `MODEL_DEFAULT_CHANGED`

---

### System Prompts

#### `GET /api/system-prompts`

**Auth**: TECH_LEAD+ | **Source**: US-009

```json
{
  "data": [
    {
      "id": "clxsp001",
      "name": "AGS Backend Standard",
      "content": "ตอบตาม AGS coding standard: NestJS + TypeScript...",
      "priority": 1,
      "isActive": true,
      "updatedBy": { "id": "clxu002", "name": "Kritsada T." },
      "updatedAt": "2026-08-20T04:00:00.000Z"
    }
  ],
  "meta": { "activeCount": 1, "maxActive": 5 }
}
```

---

#### `POST /api/system-prompts` · `PATCH /api/system-prompts/{id}`

**Auth**: TECH_LEAD+ | **Source**: US-009

```json
{ "name": "AGS Security Rules", "content": "ห้ามแนะนำ...", "priority": 2, "isActive": true }
```

**Errors**: `422 BUSINESS_RULE_VIOLATION` เมื่อจะทำให้ active เกิน 5 — `details: {"activeCount":5,"maxActive":5}`

บันทึก audit `SYSTEM_PROMPT_UPDATED`

---

#### `DELETE /api/system-prompts/{id}`

**Auth**: TECH_LEAD+ | `204`

---

### Users (Admin)

#### `GET /api/users`

**Auth**: ADMIN | **Source**: US-002

Query: `?role=DEVELOPER&page=1&pageSize=50`

```json
{
  "data": [
    {
      "id": "clxu001",
      "name": "Somchai P.",
      "email": "somchai@ags.local",
      "image": "https://avatars.githubusercontent.com/u/12345",
      "role": "DEVELOPER",
      "isActive": true,
      "activeSessionCount": 1,
      "createdAt": "2026-08-01T02:00:00.000Z"
    }
  ],
  "meta": { "page": 1, "pageSize": 50, "total": 8, "totalPages": 1 }
}
```

---

#### `PATCH /api/users/{id}`

**Auth**: ADMIN | **Source**: US-002

```json
{ "role": "TECH_LEAD", "isActive": true }
```

**Errors**
- `422 BUSINESS_RULE_VIOLATION` — จะทำให้ไม่เหลือ ADMIN ในระบบ (`details: {"reason":"LAST_ADMIN"}`)
- `403 FORBIDDEN` — ไม่ใช่ ADMIN

บันทึก audit `ROLE_CHANGED` หรือ `USER_DEACTIVATED` พร้อม `targetUserId`

---

#### `DELETE /api/users/{id}/sessions`

Revoke ทุก session ของผู้ใช้ทันที

**Auth**: ADMIN | **Source**: US-002 | `204`

บันทึก audit `SESSION_REVOKED`

---

#### `POST /api/users/me/acknowledge-policy`

**Auth**: DEVELOPER+ | **Source**: US-015

Request: ไม่มี body

`200`
```json
{ "data": { "policyAcknowledgedAt": "2026-08-25T09:15:00.000Z" } }
```

---

### Audit

#### `GET /api/audit`

**Auth**: ADMIN | **Source**: US-013

Query: `?userId=&eventType=&outcome=&from=&to=&page=1&pageSize=50&sort=createdAt&order=desc`

```json
{
  "data": [
    {
      "id": "1042",
      "userId": "clxu001",
      "userName": "Somchai P.",
      "eventType": "AI_INTERACTION",
      "outcome": "SUCCESS",
      "modelUsed": "z-ai/glm-5.2:free",
      "promptTokens": 1240,
      "responseTokens": 380,
      "conversationId": "clx9z8y7x6w5v4u3t2s1",
      "detectionCategory": null,
      "targetUserId": null,
      "createdAt": "2026-08-25T08:32:04.000Z"
    },
    {
      "id": "1041",
      "userId": "clxu001",
      "userName": "Somchai P.",
      "eventType": "SENSITIVE_DATA_OVERRIDE",
      "outcome": "BLOCKED",
      "detectionCategory": "API_KEY",
      "createdAt": "2026-08-25T08:30:12.000Z"
    }
  ],
  "meta": { "page": 1, "pageSize": 50, "total": 1042, "totalPages": 21 }
}
```

> ไม่มี field สำหรับเนื้อหา prompt/response และ `detectionCategory` เก็บเฉพาะประเภท (US-012, US-013)

---

#### `POST /api/audit/purge`

ลบ audit เก่ากว่า 90 วัน + session ที่หมดอายุ

**Auth**: ADMIN | **Source**: US-013

`200`
```json
{ "data": { "auditRowsDeleted": 3420, "expiredSessionsDeleted": 12 } }
```

---

### Health

#### `GET /api/health`

**Auth**: public (internal only ตอน deploy จริง) | **Source**: D3-19

`200`
```json
{
  "status": "ready",
  "uptime": 84213,
  "checks": { "database": { "status": "ok", "latencyMs": 2 } },
  "version": "0.1.0"
}
```

`503`
```json
{
  "status": "not_ready",
  "uptime": 12,
  "failures": ["database"],
  "checks": { "database": { "status": "error", "error": "connection refused" } }
}
```

ไม่ตรวจ OpenRouter โดยเจตนา — ดูเหตุผลใน components.md C15

---

## Endpoint → Story Traceability

| Endpoint | Method | Story |
|---|---|---|
| `/api/auth/*` | GET/POST | US-001 |
| `/api/auth/session` | GET | US-001, US-002 |
| `/api/chat` | POST | US-003, US-006, US-008, US-012 |
| `/api/conversations` | GET | US-004, US-011 |
| `/api/conversations` | POST | US-004 |
| `/api/conversations/{id}` | GET | US-004, US-011 |
| `/api/conversations/{id}` | DELETE | US-004, US-011 |
| `/api/models` | GET | US-007 |
| `/api/models/{modelId}` | PATCH | US-010 |
| `/api/system-prompts` | GET/POST | US-009 |
| `/api/system-prompts/{id}` | PATCH/DELETE | US-009 |
| `/api/users` | GET | US-002 |
| `/api/users/{id}` | PATCH | US-002 |
| `/api/users/{id}/sessions` | DELETE | US-002 |
| `/api/users/me/acknowledge-policy` | POST | US-015 |
| `/api/audit` | GET | US-013 |
| `/api/audit/purge` | POST | US-013 |
| `/api/health` | GET | D3-19 (ops) |

**Story ที่ไม่มี endpoint ของตัวเอง**: US-005 (code block rendering — เป็น client-side rendering ของ response จาก `/api/chat`), US-014 (secret handling — cross-cutting ไม่ใช่ endpoint)
