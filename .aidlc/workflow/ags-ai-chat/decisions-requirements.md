# Requirements Decisions

## Context Summary
- **Project**: AGS AI Developer Assistant — Enterprise LLM Gateway & Web Chat
- **Type**: Greenfield
- **Scope**: new (comprehensive mode)
- **Stack**: TypeScript (Next.js 14 + NestJS) + Python (FastAPI) / PostgreSQL + Redis / Amazon Bedrock
- **Users**: developer team 50-100 คน (9 user types)
- **Key constraints**: PDPA compliance, MVP ≤ 3 เดือน, SLA ≥ 99.5%, P95 ≤ 5s
- **UI Mockup**: chat interface (sidebar history, main chat, context panel, model selector)

---

## Decision Questions

### D1-1: Feature Scope
**Question**: ขอบเขตของ MVP ที่ต้อง deliver ใน 3 เดือนครอบคลุมอะไรบ้าง?
- 1) Full product — ทุก feature ตาม FR (chat, routing, tracking, admin, RBAC, file upload) 
- 2) Core MVP — เฉพาะ chat + model routing + auth + conversation history **(Recommended)**
- 3) Minimal MVP — เฉพาะ chat + single model (Claude) + basic auth
- 4) Other (please specify): _______

**Answer**: 2

---

### D1-2: User Types Priority
**Question**: สำหรับ MVP จะ focus user type ไหนเป็นหลัก?
- 1) ทุก user type (9 ประเภท) พร้อมกัน
- 2) Developer-focused — Backend Dev, Frontend Dev, Tech Lead + basic admin **(Recommended)**
- 3) Admin-focused — Platform Admin + basic chat
- 4) Other (please specify): _______

**Answer**: 2

---

### D1-3: Core Functionality Priority
**Question**: ฟังก์ชันหลักที่ต้องมีใน MVP (เลือกทั้งหมดที่จำเป็น)?
- 1) Chat + Multi-model routing + Conversation history + Auth (RBAC) **(Recommended)**
- 2) Chat + Single model + Auth only
- 3) Chat + Multi-model + History + Auth + Usage tracking + File upload + System prompts
- 4) Other (please specify): _______

**Answer**: 1

---

### D1-4: Data Entities
**Question**: ข้อมูลหลักที่ระบบต้องจัดเก็บมีอะไรบ้าง?
- 1) Users, Conversations, Messages, Models เท่านั้น **(Recommended)**
- 2) Users, Conversations, Messages, Models, Teams, Projects, UsageRecords, SystemPrompts, Files
- 3) Users, Conversations, Messages เท่านั้น (minimal)
- 4) Other (please specify): _______

**Answer**: 1

---

### D1-5: Integration Points
**Question**: ระบบภายนอกที่ต้องเชื่อมต่อสำหรับ MVP?
- 1) Amazon Bedrock (LLM) + AWS Cognito (Auth) เท่านั้น
- 2) Bedrock + Cognito + OpenWebUI (existing) + GitLab
- 3) Bedrock + Cognito + OpenWebUI + GitLab + Prometheus/Grafana + Cloudflare
- 4) Other (please specify): **OpenRouter API (free models) + Auth provider ฟรี (pending)**

**Answer**: 4 — OpenRouter API (free tier models) แทน Amazon Bedrock, auth provider รอยืนยัน

---

### D1-6: Business Rules & Constraints
**Question**: business rules ด้าน data privacy ที่ต้อง enforce ตั้งแต่ MVP?
- 1) ทุกข้อ — PDPA compliance, data isolation, audit log, sensitive data detection, no-training policy **(Recommended)**
- 2) เฉพาะ data isolation + no-training policy (core security)
- 3) Basic auth + encryption เท่านั้น (enforce เพิ่มทีหลัง)
- 4) Other (please specify): _______

**Answer**: 1

---

### D1-7: Personas
**Question**: ต้องการสร้าง Persona document สำหรับแต่ละ user type ไหม?
- 1) Yes — สร้าง personas สำหรับ user types หลักที่ focus ใน MVP **(Recommended)**
- 2) Yes — สร้างทุก 9 user types
- 3) No — ไม่ต้องสร้าง personas
- 4) Other (please specify): _______

**Answer**: 1

---

### D1-8: Team Size
**Question**: จำนวน developer ที่จะร่วมพัฒนาโปรเจกต์นี้?
- 1) Solo (1 developer)
- 2) Small team (2–3)
- 3) Medium team (4–8) **(Recommended)**
- 4) Large team (9+)

**Answer**: 3

---

### D1-9: Non-Functional Requirements
**Question**: NFR ที่ต้องระบุเป็น acceptance criteria ใน MVP?
- 1) Performance (P95 ≤ 5s) + Security (encryption, RBAC, audit log) + Data Privacy (PDPA) **(Recommended)**
- 2) Performance + Security เท่านั้น
- 3) ทั้งหมดตาม requirement doc (Performance + Security + Privacy + SLA + Scalability)
- 4) Other (please specify): _______

**Answer**: 1

---

### D1-10: Out of Scope (MVP)
**Question**: อะไรที่ไม่อยู่ใน scope ของ MVP?
- 1) Admin billing/chargeback, Red/Blue team features, repository indexing, custom model fine-tuning **(Recommended)**
- 2) เฉพาะ Red/Blue team features
- 3) ไม่ตัดอะไรออก — ทำทั้งหมด
- 4) Other (please specify): _______

**Answer**: 1

---

## Decisions Summary
<!-- Machine-readable compact summary. Downstream phases: read ONLY this section. -->
- D1-1 Feature Scope: Core MVP — chat + model routing + auth + conversation history
- D1-2 User Types Priority: Developer-focused — Backend Dev, Frontend Dev, Tech Lead + basic admin
- D1-3 Core Functionality: Chat + Multi-model routing + Conversation history + Auth (RBAC)
- D1-4 Data Entities: Users, Conversations, Messages, Models
- D1-5 Integrations: OpenRouter API (free tier models) + GitHub OAuth (auth) — ดู Add-on section และ decisions-design.md § Add-on
- D1-6 Business Rules: Full PDPA compliance, data isolation, audit log, sensitive data detection, no-training policy
- D1-7 Personas: Yes — สร้างสำหรับ user types หลักที่ focus ใน MVP
- D1-8 Team Size: Medium team (4–8)
- D1-9 NFR: Performance (P95 ≤ 5s) + Security (encryption, RBAC, audit log) + Data Privacy (PDPA)
- D1-10 Out of Scope: Admin billing/chargeback, Red/Blue team features, repository indexing, custom model fine-tuning

---

**Instructions**: กรอกคำตอบด้านบนแล้วตอบ "done" หรือพิมพ์ "use recommendations" เพื่อใช้ตัวเลือกที่แนะนำทั้งหมด

---

## Add-on — LLM Provider Change (2025-08-25)

ผู้ใช้ขอเปลี่ยนจาก Amazon Bedrock เป็น **OpenRouter API (free models)** เพื่อลดต้นทุนในบริบท workshop

### การตัดสินใจที่ยืนยันแล้ว

| # | หัวข้อ | การตัดสินใจ |
|---|--------|-------------|
| A1 | LLM Provider | OpenRouter API — free tier models เท่านั้น |
| A2 | Default model | `minimax/minimax-m3:free` (1M context, coding index 58.6) |
| A3 | NFR scale | ปรับเป็น **workshop scale** — ไม่ใช่ 50-100 concurrent (ปรับตาม free tier rate limit) |
| A4 | No-training policy (US-015) | แก้ acceptance criteria อ้าง **OpenRouter data policy** แทน AWS Bedrock policy |
| A5 | Data residency | **Known limitation** — OpenRouter route ไป provider ทั่วโลก ควบคุม region ไม่ได้ (ยอมรับในบริบท workshop) |
| A6 | Auth provider | ~~NextAuth.js + Credentials provider~~ → **superseded ในช่วง design**: NextAuth v4 Credentials ใช้กับ database session ไม่ได้ จึงเปลี่ยนเป็น **NextAuth.js + GitHub OAuth + Prisma adapter + database session** (ดู `decisions-design.md` § Add-on B1–B8) |

### Free models ที่ใช้ได้ (verified จาก OpenRouter API 2025-08-25)

| Model ID | Context | Coding Index | บทบาทที่เสนอ |
|----------|---------|:---:|--------------|
| `z-ai/glm-5.2:free` | 256K | 68.8 | Code generation (ดีที่สุดในกลุ่มฟรี) |
| `minimax/minimax-m3:free` | 1M | 58.6 | **Default** — general + long context |
| `thinkingmachines/inkling:free` | 1M | 52.1 | General Q&A |
| `poolside/laguna-s-2.1:free` | 262K | — | Coding agent |
| `nvidia/nemotron-3.5-content-safety:free` | 128K | — | Guardrail (US-012 sensitive data detection) |

### API Key Handling (บังคับ)

- เก็บใน `.env` ที่ gitignore แล้ว ผ่านตัวแปร `OPENROUTER_API_KEY`
- **ฝั่ง backend เท่านั้น** — ห้ามใช้ prefix `VITE_*` / `NEXT_PUBLIC_*` เพราะจะถูก bundle เข้า client
- Key ที่ใช้ใน workshop ถือว่า **exposed แล้ว** (ส่งผ่านแชต) → ต้อง revoke/rotate ที่ openrouter.ai/keys เมื่อจบ workshop
- ห้าม hardcode ในซอร์สโค้ด ห้าม commit

### ผลกระทบต่อ artifacts (ต้อง regenerate)

- `requirements.md` — US-007, US-008, US-010, US-015 (model names, provider, policy), NFR section
- `personas.md` — ปรับ implications ที่อ้าง Bedrock
- `blueprints/product.md` — integrations, domain language, success criteria
- `blueprints/tech.md` — LLM layer, auth layer
- `specs/context.md` — stack summary
