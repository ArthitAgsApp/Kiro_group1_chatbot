# Context Assessment

## Summary
- **Type**: Greenfield
- **Scope**: new
- **Stack**: TypeScript / Next.js 16 (single service) / PostgreSQL 17 + Prisma 7 / OpenRouter API (free tier)
- **Architecture**: Layered monolith — UI + Route Handlers + Service layer ใน Next.js app เดียว → OpenRouter
- **Feature**: Enterprise LLM Gateway & Web Chat Developer Assistant (workshop scale 5-10 concurrent)
- **Impact**: New standalone
- **Complexity**: High — 10+ stories, 3 domains (Chat/Auth/Admin), 9 user types
- **Recommendations**: Personas [Yes], Units [No — comprehensive mode], NFR [Yes]

## Project Overview
- **Type**: Greenfield
- **Assessment Date**: 2025-08-25T13:48:00+07:00

## Technology Stack
- **Languages**: TypeScript (Python ถูกตัดออกใน design phase — ไม่แยก AI service)
- **Frameworks**: Next.js 16 (UI + Route Handlers ใน service เดียว)
- **Build System**: npm (single package)
- **Testing**: Vitest + fast-check + Playwright + MSW
- **Infrastructure**: Docker Compose 2 containers (D3-16) — cloud target pending
- **LLM**: OpenRouter API, free tier models only
- **Auth**: NextAuth + GitHub OAuth + database session (Prisma adapter)

## Patterns & Conventions
N/A — greenfield project. จะกำหนดใน design phase.

## Codebase Analysis
N/A — greenfield project.

## Feature Impact

**Affected Areas**: New standalone — สร้างระบบใหม่ทั้งหมด

| Area | Impact | Reason |
|------|--------|--------|
| Frontend (Web Chat UI) | New | React 19 / Next.js 16 chat interface ตาม UI mockup |
| Backend (Route Handlers) | New | Next.js API routes — chat SSE, conversations, admin, audit |
| Model Routing Layer | New | service layer เลือก free model + fallback chain |
| Database | New | PostgreSQL สำหรับ user/conversation/usage data |
| Infrastructure | New | Docker Compose 2 containers (app + PostgreSQL) — Redis ตัดออกตาม D3-11 |
| Auth & RBAC | New | NextAuth + GitHub OAuth + database session + RBAC 3 roles (default-deny) |

## Recommendations

- Story Count: High (11+) — ครอบคลุม chat, model routing, auth, usage tracking, admin
- Domain Boundaries: Chat Domain, Auth/User Domain, Admin/Monitoring Domain
- User Types: 9 ประเภท (Platform Admin, PO/BA, Tech Lead, Backend Dev, Frontend Dev, DevSecOps, AI/ML Engineer, Red Team, Blue Team)
- Integration Points: OpenRouter API (free tier LLM) — auth เป็น self-hosted ไม่ใช่ external integration
- **Personas**: Yes — มี 9 user types ที่มีความต้องการต่างกันชัดเจน
- **Units**: No — ใช้ comprehensive mode ตาม hands-on policy (ไม่แบ่ง units)
- **NFR**: Yes — มี NFR ด้าน security, performance (P95 ≤ 5s), data privacy (PDPA) ที่สำคัญ

## Scope

- **Detected scope**: new
- **Rationale**: Greenfield project — สร้างใหม่ทั้งหมดจาก empty repository, ไม่มี legacy code
- **Phases skipped**: decomposition (ตาม hands-on policy — comprehensive mode)

## Recommended Workflow

```
┌─────────────┐     ┌──────────────────┐     ┌──────────┐     ┌─────────┐     ┌───────────┐     ┌─────────────────┐     ┌──────────┐
│ ▶ Context   │────▶│  Requirements    │────▶│  Design  │────▶│  Tasks  │────▶│ Implement │────▶│ Build and Test  │────▶│  Deploy  │
│  (current)  │     │  (D1 gate)       │     │ (D3 gate)│     │         │     │           │     │                 │     │ (optional)│
└─────────────┘     └──────────────────┘     └──────────┘     └─────────┘     └───────────┘     └─────────────────┘     └──────────┘
```

**โหมด**: Comprehensive (ไม่แบ่ง units, ทำทีเดียวทั้ง feature)
**หมายเหตุ**: ข้าม Decomposition ตาม hands-on-project policy

## External References

| Source | Type | What was used |
|--------|------|---------------|
| initial-requirements/project-requirements/Usecase 1 - Chat bot LLM.md | Requirements | FR, NFR, Tech Stack, Business Rules, Exception Cases |
| ui-mockup.html | UI Mockup | Chat interface design — sidebar, chat area, context panel, model selector |
| OpenRouter models API (2025-08-25) | Model catalog | Free-tier model IDs, context windows, coding benchmarks |

## Add-on — Stack Change (2025-08-25)

มีการเปลี่ยน stack สองรอบ:

**รอบที่ 1 (requirements phase)** — LLM provider เปลี่ยนจาก **Amazon Bedrock → OpenRouter (free tier)** และ auth จาก **AWS Cognito → NextAuth.js** เพื่อลดต้นทุนในบริบท workshop

ผลกระทบ: NFR ปรับเป็น workshop scale (5-10 concurrent, P95 ≤ 15s), data residency บันทึกเป็น known limitation, AWS-specific components (RDS, EKS, CloudFront, Secrets Manager, OpenSearch) ถูกตัดออก

รายละเอียด: `decisions-requirements.md` § Add-on A1–A6

**รอบที่ 2 (design phase)** — พบว่า NextAuth v4 Credentials provider ใช้กับ database session ไม่ได้ (ข้อจำกัดเชิงสถาปัตยกรรมของ v4) จึงเปลี่ยนเป็น **GitHub OAuth + database session**; เลือก **single Next.js service** ไม่แยก NestJS/FastAPI ตาม D3-2; Redis ถูกตัดออกตาม D3-11

ผลกระทบ: US-001 / US-002 / US-014 เขียนใหม่, เพิ่มตาราง Account / Session / VerificationToken (adapter บังคับ), Python ถูกตัดออกจาก stack, Argon2 ไม่ใช้แล้ว

รายละเอียด: `decisions-design.md` § Add-on B1–B8
