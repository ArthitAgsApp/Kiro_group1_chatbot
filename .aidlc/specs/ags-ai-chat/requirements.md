# Requirements — AGS AI Developer Assistant

## Summary
- **Total Stories**: 15 across 5 functional areas
- **Priority**: 8 High, 5 Medium, 2 Low
- **User Types**: Backend Dev, Frontend Dev, Tech Lead, Platform Admin
- **Key Entities**: Users, Conversations, Messages, Models
- **Integrations**: OpenRouter API (free tier LLM models), GitHub OAuth (authentication)
- **Core Flows**:
  - Developer login ด้วย GitHub → เปิด chat → ส่งข้อความ → ได้คำตอบ streaming จาก AI model
  - Admin จัดการ users/models → ดู audit log
  - System route request → เลือก free model ตาม task type → เรียก OpenRouter → return response
  - User attach file → system inject as context → AI ตอบ context-aware
  - System detect sensitive data → warn → log incident

> **Scale note**: NFR ใน MVP นี้เป็น **workshop scale** (ดู Non-Functional Notes) ไม่ใช่ production target 50-100 concurrent users เนื่องจากใช้ OpenRouter free tier ที่มี rate limit

---

## 1. Authentication & Authorization

### US-001: User Login with GitHub OAuth
**As a** developer, **I want to** login ด้วยบัญชี GitHub **so that** ฉันเข้าถึงระบบ chat ได้อย่างปลอดภัยโดยไม่ต้องจำรหัสผ่านใหม่

**Priority**: High  
**Acceptance Criteria**:
- WHEN user navigates to `/login`, THEN the system shall display a single "Sign in with GitHub" action
- WHEN user completes the GitHub authorization flow successfully, THEN the system shall persist the user and account records, create a database-backed session, and redirect to the chat interface
- WHEN a GitHub account signs in for the first time, THEN the system shall create the user with the default role `Developer`
- The system shall not store passwords; no password field shall exist in the schema
- IF the OAuth callback returns an error or the user denies authorization, THEN the system shall return to `/login` with a message explaining that sign-in did not complete
- IF a request to a protected route has no valid session, THEN the system shall redirect to `/login`
- WHEN a session record is deleted server-side, THEN the affected user's next request shall be treated as unauthenticated

**Dependencies**: NextAuth GitHub provider, `@next-auth/prisma-adapter`, registered GitHub OAuth App  
**Source**: D1-3, decisions-design.md § Add-on B1–B8

---

### US-002: Role-Based Access Control
**As a** platform admin, **I want to** assign roles (Admin, TechLead, Developer) to users **so that** แต่ละคนเข้าถึงได้เฉพาะ feature ที่เหมาะกับบทบาท

**Priority**: High  
**Acceptance Criteria**:
- The system shall enforce 3 roles: Admin (full access), TechLead (chat + system prompts + audit view), Developer (chat only)
- The system shall read the user's role from the database on each session lookup and verify it server-side on every protected request
- WHEN a user with Developer role requests an admin endpoint, THEN the system shall return HTTP 403 and display "Access Denied"
- WHEN admin changes a user's role, THEN the new role shall take effect on that user's next request
- WHEN admin revokes a user's session, THEN the system shall delete the session record and the user shall be unauthenticated immediately
- IF role is missing or unrecognized on a request, THEN the system shall deny access (default-deny)

**Dependencies**: US-001  
**Source**: D1-3, decisions-design.md § Add-on B3/B6

---

## 2. Chat Interface

### US-003: Send Message and Receive AI Response
**As a** developer, **I want to** พิมพ์ข้อความแล้วได้คำตอบจาก AI model **so that** ฉันได้รับความช่วยเหลือในการเขียนโค้ด

**Priority**: High  
**Acceptance Criteria**:
- WHEN user submits a message (click send or Ctrl+Enter), THEN the system shall forward it to OpenRouter and stream the response back via Server-Sent Events
- WHILE the AI is generating a response, THEN the system shall display a loading indicator and disable the send button
- IF OpenRouter returns HTTP 429 (rate limited), THEN the system shall display "โมเดลกำลังใช้งานหนาแน่น กรุณาลองใหม่" and offer a retry action
- IF OpenRouter returns any other error, THEN the system shall display a user-friendly message without exposing internal error details or the API key
- The system shall never expose `OPENROUTER_API_KEY` to the browser; all model calls shall originate from the backend

**Dependencies**: US-001, US-007  
**Source**: D1-3, ui-mockup.html, Add-on A1

---

### US-004: Conversation History
**As a** developer, **I want to** ดูประวัติสนทนาที่ผ่านมา **so that** ฉันกลับมาดู context เดิมหรือต่อยอดสนทนาได้

**Priority**: High  
**Acceptance Criteria**:
- WHEN user opens the application, THEN the system shall display the conversation list in the sidebar sorted by last activity (newest first)
- WHEN user selects a conversation, THEN the system shall load its messages within 2 seconds
- WHEN user clicks "New Chat", THEN the system shall create an empty conversation and set it as active
- WHEN a conversation receives its first message, THEN the system shall generate a title from that message (first 50 characters)

**Dependencies**: US-003  
**Source**: D1-3, ui-mockup.html

---

### US-005: Code Block Rendering
**As a** developer, **I want to** เห็น code ที่ AI ตอบกลับมาในรูปแบบ syntax highlighted **so that** ฉันอ่านและ copy code ได้ง่าย

**Priority**: Medium  
**Acceptance Criteria**:
- WHEN an AI response contains a markdown code block, THEN the system shall render it with syntax highlighting for the detected language
- WHEN user clicks "Copy" on a code block, THEN the system shall copy its content to the clipboard and show a confirmation for 2 seconds
- The system shall support highlighting for at minimum: TypeScript, JavaScript, Python, SQL, YAML, JSON
- The system shall escape all rendered markdown content to prevent XSS from model output

**Dependencies**: US-003  
**Source**: ui-mockup.html

---

### US-006: File Upload as Context
**As a** developer, **I want to** upload ไฟล์ (source code, API spec, docs) เป็น context **so that** AI เข้าใจ context ของโปรเจกต์และตอบได้ตรงจุด

**Priority**: Medium  
**Acceptance Criteria**:
- WHEN user attaches a file of 1MB or less, THEN the system shall upload it and display its name in the input area
- The system shall accept only these extensions: `.ts`, `.js`, `.py`, `.json`, `.yaml`, `.yml`, `.md`, `.txt`, `.sql`
- WHEN user sends a message with an attached file, THEN the system shall include the file content as context in the request to OpenRouter
- IF the file exceeds 1MB or has an unsupported extension, THEN the system shall reject it with an explanatory message and not send the request
- IF the combined prompt plus file content exceeds the active model's context window, THEN the system shall warn the user and not send the request

**Dependencies**: US-003  
**Source**: D1-3, ui-mockup.html

> **Note**: จำกัดที่ 1MB (ไม่ใช่ 10MB เดิม) เพราะ free tier มี token limit ต่อ request

---

## 3. Model Routing

### US-007: Multi-Model Selection
**As a** developer, **I want to** เลือก AI model ที่ต้องการใช้ **so that** ฉันใช้ model ที่เหมาะกับงาน

**Priority**: High  
**Acceptance Criteria**:
- The system shall display the available free models in the right panel with a status indicator (available / unavailable)
- The system shall support at minimum these OpenRouter free models: `minimax/minimax-m3:free` (default), `z-ai/glm-5.2:free` (code generation), `thinkingmachines/inkling:free` (general Q&A)
- WHEN user selects a model, THEN all subsequent messages in that conversation shall route to the selected model
- The system shall only permit models present in a server-side allowlist of free-tier model IDs
- IF a client requests a model ID outside the allowlist, THEN the system shall reject the request with HTTP 400

**Dependencies**: OpenRouter API access  
**Source**: D1-3, Add-on A1/A2, ui-mockup.html

---

### US-008: Automatic Model Routing
**As a** developer, **I want to** ให้ระบบ auto-route request ไปยัง model ที่เหมาะสมตาม task type **so that** ฉันไม่ต้องเลือก model เองทุกครั้ง

**Priority**: Medium  
**Acceptance Criteria**:
- WHEN user sends a message without selecting a model, THEN the system shall classify the message and route code-related requests to `z-ai/glm-5.2:free` and all others to `minimax/minimax-m3:free`
- WHEN the system auto-routes, THEN it shall display the resolved model name and latency in the response metadata
- IF the selected model returns HTTP 429, THEN the system shall retry once with the next model in the fallback chain before surfacing an error
- IF all allowlisted models are rate limited, THEN the system shall display the rate-limit message and preserve the user's unsent input

**Dependencies**: US-007  
**Source**: FR-02, Add-on A3

---

## 4. System Configuration

### US-009: Organization System Prompts
**As a** tech lead, **I want to** ตั้ง system prompt ระดับองค์กร (coding standards, security rules) **so that** AI ตอบตาม standard ของทีมทุกครั้ง

**Priority**: High  
**Acceptance Criteria**:
- WHEN a TechLead or Admin opens system prompt settings, THEN the system shall display the active prompts with edit capability
- WHEN a system prompt is saved, THEN all subsequent conversations shall include it as the system message
- The system shall support at most 5 active system prompts, concatenated in priority order
- IF a user without TechLead or Admin role requests the system prompt endpoints, THEN the system shall return HTTP 403

**Dependencies**: US-002  
**Source**: D1-3, FR-02

---

### US-010: Model Configuration
**As a** platform admin, **I want to** จัดการ models ที่ available ในระบบ **so that** ฉันควบคุมว่า developer ใช้ model ไหนได้

**Priority**: Medium  
**Acceptance Criteria**:
- WHEN admin opens model configuration, THEN the system shall list the allowlisted free models with their enabled/disabled state and context window size
- WHEN admin toggles a model's state, THEN the change shall take effect for all users on their next request
- WHEN admin sets a default model, THEN new conversations shall use it unless the user selects otherwise
- The system shall reject any attempt to enable a model whose OpenRouter pricing is not zero

**Dependencies**: US-002, OpenRouter API  
**Source**: D1-5, Add-on A1

---

## 5. Security & Data Privacy

### US-011: Data Isolation Between Users
**As a** developer, **I want to** มั่นใจว่าสนทนาของฉันไม่ถูกเห็นโดยคนอื่น **so that** ข้อมูลโค้ดและสนทนาของฉันปลอดภัย

**Priority**: High  
**Acceptance Criteria**:
- The system shall scope every conversation and message query by the authenticated user's ID
- WHEN a user requests the conversations list, THEN the system shall return only conversations owned by that user
- IF a user requests a conversation ID they do not own, THEN the system shall return HTTP 403 without revealing whether the ID exists
- The system shall enforce ownership checks server-side; client-supplied user identifiers shall never be trusted

**Dependencies**: US-001, US-002  
**Source**: D1-6, NFR-02

---

### US-012: Sensitive Data Detection (Pre-flight)
**As a** developer, **I want to** ได้รับ warning ถ้าฉันส่ง code ที่มี credentials/PII **so that** ข้อมูลลับไม่หลุดไปยัง AI model

**Priority**: High  
**Acceptance Criteria**:
- WHEN a message or attached file matches a sensitive pattern (API key, password, bearer token, private key header, Thai national ID, Thai phone number), THEN the system shall display a warning dialog before sending
- WHEN user confirms "Send Anyway", THEN the system shall log the incident (userId, timestamp, pattern category — **not** the matched value) and proceed
- WHEN user cancels, THEN the message shall not be sent and the input shall remain editable
- The system shall run detection server-side before any outbound call to OpenRouter, so bypassing the client cannot skip the check
- The system shall never write the matched sensitive value to logs or audit records

**Dependencies**: US-003  
**Source**: D1-6, EX-01

> **Optional enhancement**: ใช้ `nvidia/nemotron-3.5-content-safety:free` (guardrail model ฟรี) เป็น second-pass detection — ไม่บังคับใน MVP

---

### US-013: Audit Logging
**As a** platform admin, **I want to** ดู audit log ของ AI interactions ทั้งหมด **so that** ฉันตรวจสอบการใช้งานย้อนหลังได้

**Priority**: High  
**Acceptance Criteria**:
- The system shall log every AI interaction with: userId, timestamp, modelUsed, promptTokenCount, responseTokenCount, conversationId, outcome (success / rate-limited / error)
- The system shall log every authentication event (login success, login failure, lockout) and every admin action (role change, model toggle, system prompt edit)
- The system shall NOT store prompt or response content in audit records
- WHEN admin opens the audit log view, THEN the system shall display records sortable by date, user, or model, paginated at 50 per page
- The system shall retain audit records for at least 90 days
- IF a non-Admin user requests audit endpoints, THEN the system shall return HTTP 403

**Dependencies**: US-002, US-003  
**Source**: D1-6, NFR-02

---

### US-014: Encryption and Secret Handling
**As a** platform admin, **I want to** มั่นใจว่าข้อมูลและ secrets ถูกป้องกันอย่างเหมาะสม **so that** ระบบผ่าน security baseline

**Priority**: Medium  
**Acceptance Criteria**:
- The system shall serve all traffic over TLS 1.2 or higher in staging and production; HTTP requests shall be redirected to HTTPS
- The system shall read `OPENROUTER_API_KEY`, `GITHUB_ID`, `GITHUB_SECRET`, `NEXTAUTH_SECRET`, and `DATABASE_URL` from environment variables only; these values shall never appear in source code, client bundles, or logs
- The system shall enable encryption at rest on the PostgreSQL instance in staging and production
- The system shall store session cookies with HttpOnly, Secure, and SameSite attributes
- The system shall store OAuth access and refresh tokens only in the `Account` table, never in client-accessible storage
- IF a required secret is missing at startup, THEN the system shall fail fast with a clear message that names the missing variable without printing its value

**Dependencies**: Infrastructure setup, GitHub OAuth App  
**Source**: D1-6, NFR-02, Add-on API Key Handling, decisions-design.md § Add-on B7

---

### US-015: Data Handling Policy Disclosure
**As a** platform admin, **I want to** ให้ผู้ใช้ทราบนโยบายการใช้ข้อมูลของ OpenRouter **so that** ทีมไม่ส่งข้อมูลลับไปยัง provider ที่ควบคุมไม่ได้

**Priority**: Low  
**Acceptance Criteria**:
- The system shall display a persistent notice in the chat footer stating that prompts are processed by third-party model providers via OpenRouter and must not contain production or customer data
- The system shall document, in the repository, the OpenRouter data policy setting in use and which free-tier providers may retain prompts
- WHEN a user logs in for the first time, THEN the system shall require acknowledgement of the data handling notice before the first message can be sent
- The system shall record known limitations explicitly: **data residency cannot be guaranteed** — OpenRouter routes to providers across regions, so the `ap-southeast-1` residency requirement is not met by this MVP

**Dependencies**: OpenRouter account setup  
**Source**: D1-6, BR-02, Add-on A4/A5

---

## Story Summary

| ID | Title | Area | Priority | Dependencies |
|----|-------|------|----------|-------------|
| US-001 | User Login with GitHub OAuth | Auth | High | NextAuth GitHub provider, Prisma adapter, GitHub OAuth App |
| US-002 | Role-Based Access Control | Auth | High | US-001 |
| US-003 | Send Message and Receive AI Response | Chat | High | US-001, US-007 |
| US-004 | Conversation History | Chat | High | US-003 |
| US-005 | Code Block Rendering | Chat | Medium | US-003 |
| US-006 | File Upload as Context | Chat | Medium | US-003 |
| US-007 | Multi-Model Selection | Model Routing | High | OpenRouter |
| US-008 | Automatic Model Routing | Model Routing | Medium | US-007 |
| US-009 | Organization System Prompts | Config | High | US-002 |
| US-010 | Model Configuration | Config | Medium | US-002 |
| US-011 | Data Isolation Between Users | Security | High | US-001, US-002 |
| US-012 | Sensitive Data Detection | Security | High | US-003 |
| US-013 | Audit Logging | Security | High | US-002, US-003 |
| US-014 | Encryption and Secret Handling | Security | Medium | Infra |
| US-015 | Data Handling Policy Disclosure | Security | Low | OpenRouter |

## Story-Persona Matrix

| Story | Somchai (Backend Dev) | Apinya (Frontend Dev) | Kritsada (Tech Lead) | Manee (Admin) |
|-------|:---:|:---:|:---:|:---:|
| US-001 | Primary | Primary | Primary | Primary |
| US-002 | — | — | Secondary | Primary |
| US-003 | Primary | Primary | Secondary | — |
| US-004 | Primary | Primary | Secondary | — |
| US-005 | Primary | Primary | — | — |
| US-006 | Primary | Primary | Secondary | — |
| US-007 | Primary | Primary | Secondary | — |
| US-008 | Primary | Primary | — | — |
| US-009 | — | — | Primary | Secondary |
| US-010 | — | — | — | Primary |
| US-011 | Primary | Primary | Primary | Primary |
| US-012 | Primary | Primary | Primary | — |
| US-013 | — | — | Secondary | Primary |
| US-014 | — | — | — | Primary |
| US-015 | Secondary | Secondary | Primary | Primary |

## Non-Functional Notes

**Scale — workshop tier (ปรับตาม Add-on A3)**

| Metric | MVP target (workshop) | Original requirement (deferred) |
|--------|----------------------|--------------------------------|
| Concurrent users | 5–10 | 50–100 |
| Response time | P95 ≤ 15s (ขึ้นกับ free tier queue) | P95 ≤ 5s |
| Uptime | best effort | ≥ 99.5% SLA |
| Rate limiting | ตาม OpenRouter free tier + per-user throttle ฝั่งเรา | per-team quota |

**Security**
- TLS 1.2+ in transit, encryption at rest on PostgreSQL
- No passwords stored — authentication delegated to GitHub OAuth
- Database-backed sessions with immediate revocation; HttpOnly + Secure + SameSite cookies
- RBAC with default-deny, server-side enforcement on every protected route
- Audit retention ≥ 90 days, no prompt/response content and no secret values in logs
- Secrets from environment variables only, backend-side; `OPENROUTER_API_KEY` never reaches the client bundle

**Data Privacy**
- Per-user data isolation enforced server-side
- Sensitive data detection runs server-side before any outbound model call
- PDPA: ห้ามส่งข้อมูลส่วนบุคคลของลูกค้าเข้า prompt — บังคับผ่าน US-012 + US-015 notice

**Known Limitations**
- **Data residency ไม่รับประกัน** — OpenRouter route ไปยัง provider หลายรายทั่วโลก ไม่สามารถบังคับ `ap-southeast-1` ได้ (Add-on A5)
- **Free tier rate limits** — throughput ไม่เหมาะกับ production load, ต้องเปลี่ยนเป็น paid tier หรือ self-hosted model ก่อน go-live (Add-on A5)
- **No-training guarantee ไม่ครบ** — บาง free-tier provider อาจเก็บ prompt ไว้ปรับปรุงโมเดล ต้องตรวจ policy ต่อ provider (Add-on A5)
- **Auth ต้องต่อ internet** — GitHub OAuth ทำให้รัน offline ไม่ได้ และต้อง register OAuth App ก่อนใช้งาน (Add-on B8)
- **Auth identity อยู่ที่ GitHub** — data residency ของ identity ไม่อยู่ในองค์กร; production migration path คือย้ายไป OIDC ของ GitLab self-hosted

## External References

| Source | Stories Derived | What was used |
|--------|----------------|---------------|
| Usecase 1 - Chat bot LLM.md | US-001 to US-015 | FR-02, NFR-02, EX-01, BR-02 |
| ui-mockup.html | US-003, US-004, US-005, US-006, US-007 | Chat layout, sidebar, right panel, code block design |
| OpenRouter models API (`/api/v1/models`, 2025-08-25) | US-007, US-008, US-010 | Free-tier model IDs, context windows, coding benchmarks |
