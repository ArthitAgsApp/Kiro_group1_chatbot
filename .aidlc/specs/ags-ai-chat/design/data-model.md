# Data Model

## Overview
- **Database**: PostgreSQL 17 (Docker `postgres:17-alpine`)
- **ORM / Client**: Prisma 7.9.1 + Prisma Migrate
- **Generator**: `prisma-client-js` (legacy generator — pinned deliberately so the `@prisma/client` import path stays stable for `@next-auth/prisma-adapter`; see decisions-design.md § Risk)
- **Schema style**: relational, single schema `public`

Entities fall into two groups:

| Group | Entities | Owner |
|-------|----------|-------|
| Auth (adapter-mandated shape) | `User`, `Account`, `Session`, `VerificationToken` | `@next-auth/prisma-adapter` |
| Application | `Conversation`, `Message`, `ModelConfig`, `SystemPrompt`, `AuditLog` | this design |

---

## Entities

### User

**Purpose**: ตัวตนของผู้ใช้ในระบบ + role สำหรับ RBAC. Shape ส่วน id/name/email/emailVerified/image ถูกกำหนดโดย NextAuth adapter — ห้ามเปลี่ยนชื่อ field เหล่านี้

| Field | Type | Required | Constraints |
|-------|------|:---:|-------------|
| `id` | String (cuid) | ✅ | PK |
| `name` | String | — | จาก GitHub profile |
| `email` | String | — | UNIQUE (adapter ใช้ค้นหา) |
| `emailVerified` | DateTime | — | adapter-managed |
| `image` | String (URL) | — | avatar จาก GitHub |
| `role` | Enum `Role` | ✅ | default `DEVELOPER` |
| `isActive` | Boolean | ✅ | default `true` — false = ปิดการใช้งานโดย admin |
| `createdAt` | DateTime | ✅ | default `now()` |
| `updatedAt` | DateTime | ✅ | `@updatedAt` |

**Enum `Role`**: `ADMIN` | `TECH_LEAD` | `DEVELOPER`

**Relationships**: 1─N `Account`, 1─N `Session`, 1─N `Conversation`, 1─N `AuditLog`

**Indexes**: `email` (unique), `role` (admin list filtering)

**Business rules**
- ผู้ใช้ใหม่จาก OAuth ได้ `role = DEVELOPER` เสมอ (US-001)
- `isActive = false` → ทุก request ถูกปฏิเสธแม้ session ยังไม่หมดอายุ (US-002)
- ต้องมี `ADMIN` อย่างน้อย 1 คนตลอดเวลา — ห้าม demote admin คนสุดท้าย

---

### Account

**Purpose**: ผูก User กับ OAuth provider (GitHub) และเก็บ token — shape กำหนดโดย adapter ทั้งหมด

| Field | Type | Required | Constraints |
|-------|------|:---:|-------------|
| `id` | String (cuid) | ✅ | PK |
| `userId` | String | ✅ | FK → `User.id`, ON DELETE CASCADE |
| `type` | String | ✅ | `"oauth"` |
| `provider` | String | ✅ | `"github"` |
| `providerAccountId` | String | ✅ | GitHub user id |
| `refresh_token` | Text | — | |
| `access_token` | Text | — | |
| `expires_at` | Int | — | epoch seconds |
| `token_type` | String | — | |
| `scope` | String | — | |
| `id_token` | Text | — | |
| `session_state` | String | — | |

**Indexes**: `@@unique([provider, providerAccountId])`, `userId`

**Business rules**
- Token fields อ่านได้เฉพาะฝั่ง server — ห้าม serialize เข้า client payload (US-014)
- ห้าม log ค่า token ไม่ว่าระดับ log ใด (US-013, US-014)

---

### Session

**Purpose**: database-backed session — ทำให้ revoke ได้ทันที (D3-9, US-002)

| Field | Type | Required | Constraints |
|-------|------|:---:|-------------|
| `id` | String (cuid) | ✅ | PK |
| `sessionToken` | String | ✅ | UNIQUE |
| `userId` | String | ✅ | FK → `User.id`, ON DELETE CASCADE |
| `expires` | DateTime | ✅ | |

**Indexes**: `sessionToken` (unique), `userId`

**Business rules**
- ลบ row = ผู้ใช้ถูก sign out ทันทีในคำขอถัดไป (US-002)
- Session ที่หมดอายุถูกลบโดย purge job เดียวกับ audit retention

---

### VerificationToken

**Purpose**: ตารางที่ adapter interface ต้องมี — ระบบนี้ไม่ใช้ (ไม่มี email/passwordless flow) แต่คงไว้เพื่อให้ adapter ทำงานครบ

| Field | Type | Required | Constraints |
|-------|------|:---:|-------------|
| `identifier` | String | ✅ | |
| `token` | String | ✅ | UNIQUE |
| `expires` | DateTime | ✅ | |

**Indexes**: `@@unique([identifier, token])`

---

### Conversation

**Purpose**: หน่วยของบทสนทนาหนึ่งชุด ผูกกับเจ้าของและ model ที่เลือก

| Field | Type | Required | Constraints |
|-------|------|:---:|-------------|
| `id` | String (cuid) | ✅ | PK |
| `userId` | String | ✅ | FK → `User.id`, ON DELETE CASCADE |
| `title` | String (255) | ✅ | default `"New Chat"` |
| `modelId` | String | — | FK → `ModelConfig.modelId`; null = ใช้ auto-routing |
| `createdAt` | DateTime | ✅ | default `now()` |
| `updatedAt` | DateTime | ✅ | `@updatedAt` — ใช้เรียง sidebar |

**Relationships**: N─1 `User`, 1─N `Message`, N─1 `ModelConfig` (optional)

**Indexes**: `@@index([userId, updatedAt(sort: Desc)])` — รองรับ query sidebar โดยตรง

**Business rules**
- ทุก query ต้อง filter ด้วย `userId` ของ session (US-011)
- Title สร้างจาก 50 ตัวอักษรแรกของข้อความแรก (US-004)

---

### Message

**Purpose**: ข้อความรายตัวในบทสนทนา พร้อม metadata ของการเรียก model

| Field | Type | Required | Constraints |
|-------|------|:---:|-------------|
| `id` | String (cuid) | ✅ | PK |
| `conversationId` | String | ✅ | FK → `Conversation.id`, ON DELETE CASCADE |
| `role` | Enum `MessageRole` | ✅ | |
| `content` | Text | ✅ | |
| `modelUsed` | String | — | model id ที่ตอบข้อความนี้ (null สำหรับ role USER) |
| `promptTokens` | Int | — | |
| `completionTokens` | Int | — | |
| `latencyMs` | Int | — | |
| `attachmentName` | String (255) | — | ชื่อไฟล์ที่แนบ (เนื้อหาไม่เก็บถาวร) |
| `createdAt` | DateTime | ✅ | default `now()` |

**Enum `MessageRole`**: `USER` | `ASSISTANT`

**Indexes**: `@@index([conversationId, createdAt])`

**Business rules**
- เนื้อหาไฟล์แนบถูกส่งเป็น context ในคำขอเท่านั้น ไม่ persist (เก็บแค่ชื่อ) — ลดพื้นที่และความเสี่ยงข้อมูลรั่ว (US-006)
- ข้อความ ASSISTANT ถูกบันทึกเมื่อ stream จบสมบูรณ์; ถ้า stream ล้ม จะไม่มี row ค้าง

---

### ModelConfig

**Purpose**: allowlist ของ free model ฝั่ง server + สถานะเปิด/ปิด (US-007, US-010)

| Field | Type | Required | Constraints |
|-------|------|:---:|-------------|
| `id` | String (cuid) | ✅ | PK |
| `modelId` | String | ✅ | UNIQUE — เช่น `minimax/minimax-m3:free` |
| `displayName` | String | ✅ | |
| `role` | Enum `ModelRole` | ✅ | บทบาทใน routing |
| `contextWindow` | Int | ✅ | |
| `isEnabled` | Boolean | ✅ | default `true` |
| `isDefault` | Boolean | ✅ | default `false` |
| `fallbackOrder` | Int | ✅ | ลำดับใน fallback chain (US-008) |

**Enum `ModelRole`**: `CODE` | `GENERAL` | `GUARDRAIL`

**Indexes**: `modelId` (unique), `@@index([isEnabled, fallbackOrder])`

**Business rules**
- ห้ามมีมากกว่า 1 row ที่ `isDefault = true` — บังคับด้วย transaction ตอน set default
- ห้าม enable model ที่ราคาไม่เป็นศูนย์ — ตรวจกับ OpenRouter models API ก่อนบันทึก (US-010)
- `modelId` ที่ไม่อยู่ในตารางนี้ หรือ `isEnabled = false` → ปฏิเสธคำขอด้วย HTTP 400 (US-007)

**Seed values**

| modelId | role | contextWindow | isDefault | fallbackOrder |
|---------|------|---:|:---:|---:|
| `minimax/minimax-m3:free` | GENERAL | 1000000 | ✅ | 1 |
| `z-ai/glm-5.2:free` | CODE | 256000 | — | 2 |
| `thinkingmachines/inkling:free` | GENERAL | 1000000 | — | 3 |

---

### SystemPrompt

**Purpose**: prompt ระดับองค์กรที่ inject เข้าทุกบทสนทนา (US-009)

| Field | Type | Required | Constraints |
|-------|------|:---:|-------------|
| `id` | String (cuid) | ✅ | PK |
| `name` | String (100) | ✅ | |
| `content` | Text | ✅ | |
| `priority` | Int | ✅ | ลำดับการต่อ prompt (น้อย = มาก่อน) |
| `isActive` | Boolean | ✅ | default `true` |
| `updatedById` | String | — | FK → `User.id`, ON DELETE SET NULL |
| `updatedAt` | DateTime | ✅ | `@updatedAt` |

**Indexes**: `@@index([isActive, priority])`

**Business rules**
- Active prompt ได้ไม่เกิน 5 รายการ — ตรวจก่อน insert/activate (US-009)
- ต่อกันตาม `priority` แล้วส่งเป็น system message เดียว

---

### AuditLog

**Purpose**: บันทึกเหตุการณ์เพื่อการตรวจสอบ โดยไม่เก็บเนื้อหา prompt/response (US-013)

| Field | Type | Required | Constraints |
|-------|------|:---:|-------------|
| `id` | BigInt (autoincrement) | ✅ | PK |
| `userId` | String | — | FK → `User.id`, ON DELETE SET NULL (คงบันทึกไว้แม้ลบ user) |
| `eventType` | Enum `AuditEventType` | ✅ | |
| `outcome` | Enum `AuditOutcome` | ✅ | |
| `modelUsed` | String | — | |
| `promptTokens` | Int | — | |
| `responseTokens` | Int | — | |
| `conversationId` | String | — | ไม่ทำ FK เพื่อให้บันทึกคงอยู่หลังลบ conversation |
| `detectionCategory` | String | — | ประเภท pattern ที่ตรวจพบ — **ห้ามเก็บค่าที่ตรวจพบ** (US-012) |
| `targetUserId` | String | — | ผู้ถูกกระทำ (กรณี admin action) |
| `metadata` | Json | — | field เพิ่มเติมแบบ non-sensitive |
| `createdAt` | DateTime | ✅ | default `now()` |

**Enum `AuditEventType`**: `AI_INTERACTION` | `LOGIN_SUCCESS` | `LOGIN_FAILURE` | `LOGOUT` | `SENSITIVE_DATA_WARNING` | `SENSITIVE_DATA_OVERRIDE` | `ROLE_CHANGED` | `USER_DEACTIVATED` | `MODEL_TOGGLED` | `MODEL_DEFAULT_CHANGED` | `SYSTEM_PROMPT_UPDATED` | `SESSION_REVOKED`

**Enum `AuditOutcome`**: `SUCCESS` | `RATE_LIMITED` | `ERROR` | `BLOCKED`

**Indexes**: `@@index([userId, createdAt(sort: Desc)])`, `@@index([createdAt])` (purge), `@@index([eventType, createdAt(sort: Desc)])`

**Business rules**
- ห้ามเก็บ `content` ของ prompt/response, ห้ามเก็บค่า secret ที่ตรวจพบ (US-012, US-013)
- Retention ≥ 90 วัน — purge job ลบ row ที่ `createdAt < now() - 90 days` (US-013)
- อ่านได้เฉพาะ role `ADMIN`; `TECH_LEAD` อ่านได้เฉพาะ event ของทีมตัวเอง (อนาคต — MVP ให้ ADMIN เท่านั้น)

---

## ER Diagram

```
                        ┌──────────────────┐
                        │      User        │
                        │──────────────────│
                        │ id          PK   │
                        │ email       UQ   │
                        │ role      ENUM   │
                        │ isActive  BOOL   │
                        └────┬──┬──┬───┬───┘
              ┌──────────────┘  │  │   └──────────────┐
              │ 1:N             │  │ 1:N              │ 1:N
              ▼                 │  ▼                  ▼
    ┌───────────────┐           │ ┌──────────────┐  ┌────────────────┐
    │   Account     │           │ │ Conversation │  │   AuditLog     │
    │───────────────│           │ │──────────────│  │────────────────│
    │ id        PK  │           │ │ id       PK  │  │ id         PK  │
    │ userId    FK  │           │ │ userId   FK  │  │ userId     FK? │
    │ provider      │           │ │ modelId  FK? │  │ eventType ENUM │
    │ providerAcctId│           │ │ title        │  │ outcome   ENUM │
    │ access_token  │           │ │ updatedAt    │  │ createdAt      │
    │ refresh_token │           │ └──────┬───┬───┘  └────────────────┘
    │  UQ(provider, │           │        │   │
    │  providerAcct)│      1:N  │   1:N  │   │ N:1 (optional)
    └───────────────┘           │        ▼   └─────────────┐
                                │  ┌──────────────┐        │
              ┌─────────────────┘  │   Message    │        ▼
              ▼                    │──────────────│  ┌──────────────────┐
    ┌───────────────┐              │ id       PK  │  │   ModelConfig    │
    │   Session     │              │ convId   FK  │  │──────────────────│
    │───────────────│              │ role   ENUM  │  │ id          PK   │
    │ id        PK  │              │ content TEXT │  │ modelId     UQ   │
    │ sessionToken UQ│             │ modelUsed    │  │ role      ENUM   │
    │ userId    FK  │              │ promptTokens │  │ isEnabled  BOOL  │
    │ expires       │              │ latencyMs    │  │ isDefault  BOOL  │
    └───────────────┘              │ createdAt    │  │ fallbackOrder    │
                                   └──────────────┘  └──────────────────┘

    ┌────────────────────┐         ┌──────────────────────┐
    │ VerificationToken  │         │    SystemPrompt      │
    │────────────────────│         │──────────────────────│
    │ identifier         │         │ id            PK     │
    │ token         UQ   │         │ name                 │
    │ expires            │         │ content       TEXT   │
    │ UQ(identifier,     │         │ priority      INT    │
    │    token)          │         │ isActive      BOOL   │
    │ (adapter-required, │         │ updatedById   FK? ───┼──▶ User
    │  unused)           │         └──────────────────────┘
    └────────────────────┘

Legend: PK primary key · FK foreign key · FK? nullable FK · UQ unique
```

---

## Access Patterns

| # | Query | Frequency | Index used | Story |
|---|-------|-----------|-----------|-------|
| 1 | Session lookup by `sessionToken` (ทุก request) | สูงสุด | `Session.sessionToken` unique | US-001, US-002 |
| 2 | User + role by `id` (หลัง session lookup) | สูงสุด | `User.id` PK | US-002 |
| 3 | Conversations ของ user เรียงตาม activity | สูง | `@@index([userId, updatedAt DESC])` | US-004, US-011 |
| 4 | Messages ของ conversation เรียงตามเวลา | สูง | `@@index([conversationId, createdAt])` | US-004 |
| 5 | Enabled models เรียงตาม fallbackOrder | สูง (ทุกครั้งที่ route) | `@@index([isEnabled, fallbackOrder])` | US-007, US-008 |
| 6 | Active system prompts เรียงตาม priority | สูง (ทุกครั้งที่เรียก model) | `@@index([isActive, priority])` | US-009 |
| 7 | Account lookup by `(provider, providerAccountId)` | ต่ำ (ตอน login) | `@@unique([provider, providerAccountId])` | US-001 |
| 8 | Audit log เรียงตามวันที่ + filter user/model | ต่ำ (admin) | `@@index([userId, createdAt DESC])`, `@@index([eventType, createdAt DESC])` | US-013 |
| 9 | Purge audit rows เก่ากว่า 90 วัน | รายวัน | `@@index([createdAt])` | US-013 |
| 10 | User list สำหรับ admin + filter role | ต่ำ | `User.role` | US-002 |

**หมายเหตุด้าน N+1**: query #3 และ #4 แยกกันโดยเจตนา — sidebar ไม่ต้องโหลด message. เมื่อเปิด conversation จึงดึง messages ครั้งเดียว

---

## Migration & Seed

**Migration order** (Prisma Migrate)
1. `init_auth` — enum `Role`, ตาราง `User`, `Account`, `Session`, `VerificationToken`
2. `init_chat` — enum `MessageRole`, `ModelRole`, ตาราง `ModelConfig`, `Conversation`, `Message`
3. `init_config_audit` — ตาราง `SystemPrompt`, enum `AuditEventType`, `AuditOutcome`, ตาราง `AuditLog`

**Seed** (`prisma/seed.ts`)
- `ModelConfig` 3 rows ตามตาราง Seed values ด้านบน
- `SystemPrompt` 1 row: AGS coding standard baseline
- **Bootstrap admin**: อ่าน `BOOTSTRAP_ADMIN_EMAIL` จาก env → upsert `User` ด้วย email นั้นและตั้ง `role = ADMIN`. เมื่อเจ้าของ email login ด้วย GitHub ครั้งแรก adapter จะ link `Account` เข้ากับ user row ที่ seed ไว้ (adapter จับคู่ด้วย email)
  - ⚠️ ต้องเป็น email เดียวกับที่ตั้งเป็น public email ใน GitHub account มิฉะนั้นจะได้ user ใหม่ role `DEVELOPER` แทน — บันทึกไว้ใน README

**Purge job**: `DELETE FROM "AuditLog" WHERE "createdAt" < now() - interval '90 days'` + ลบ `Session` ที่หมดอายุ — รันด้วย route handler ที่ trigger จาก cron ภายนอก หรือ manual admin action ใน MVP
