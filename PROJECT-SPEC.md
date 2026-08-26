# AGS AI Developer Assistant — Project Specification

> Enterprise LLM Gateway & Web Chat for Software Developers

---

## Product Overview

| | |
|---|---|
| **Project** | AGS AI Developer Assistant |
| **Type** | Web application (Full-stack) |
| **Purpose** | AI-powered chat assistant for developers — coding, architecture, debugging |
| **Governance** | Role-based access, sensitive data scanning, audit logging |
| **Scale** | Workshop / small team (5-10 concurrent users) |
| **Mode** | Light + Dark theme (toggle + system preference) |

---

## Technology Stack

| Layer | Technology | Version |
|---|---|---|
| Runtime | Node.js | 24-alpine |
| Framework | Next.js (App Router) | 16.3.2 |
| UI Library | React | 19.2.8 |
| Styling | Tailwind CSS | 4.3.3 |
| Language | TypeScript | 5.9.2 |
| Database | PostgreSQL | 17-alpine |
| ORM | Prisma + @prisma/adapter-pg | 7.9.1 |
| Auth | NextAuth + GitHub OAuth (database session) | 4.24.15 |
| LLM API | OpenRouter (free tier) via openai SDK | 7.5.0 |
| Client State | Zustand | 5.0.15 |
| Validation | Zod | 4.4.3 |
| Logging | Pino (structured) | 10.3.1 |
| Testing | Vitest + fast-check | 4.1.11 / 4.9.0 |
| Deployment | Docker Compose (2 containers) | — |

---

## Architecture

```
┌─────────────────────────────────────────────────────┐
│  Browser                                            │
│  ┌────────────────┐   ┌──────────────────────┐     │
│  │  Chat UI       │   │  Admin UI (4 pages)  │     │
│  │  - Messages    │   │  - Models            │     │
│  │  - Streaming   │   │  - System Prompts    │     │
│  │  - History     │   │  - Users             │     │
│  │  - Attachments │   │  - Audit Log         │     │
│  └───────┬────────┘   └──────────┬───────────┘     │
│          │ SSE                    │ REST             │
├──────────┼────────────────────────┼─────────────────┤
│  Next.js Server (17 API endpoints)                  │
│  ┌──────────────────────────────────────────────┐   │
│  │  Middleware (session cookie check)           │   │
│  ├──────────────────────────────────────────────┤   │
│  │  Auth Guard (RBAC: ADMIN/TECH_LEAD/DEV)      │   │
│  ├──────────────────────────────────────────────┤   │
│  │  ChatOrchestrator Pipeline:                  │   │
│  │  rate limit → scan → route → build → stream  │   │
│  │  → persist → audit                           │   │
│  ├──────────────────────────────────────────────┤   │
│  │  Services: Conversation, ModelConfig,        │   │
│  │  SystemPrompt, AuditLogger, Scanner          │   │
│  └──────────────────────────────────────────────┘   │
├─────────────────────────────────────────────────────┤
│  External Services                                  │
│  ┌────────────────┐   ┌────────────────────────┐   │
│  │  OpenRouter    │   │  GitHub OAuth          │   │
│  │  (free models) │   │  (authentication)      │   │
│  └────────────────┘   └────────────────────────┘   │
├─────────────────────────────────────────────────────┤
│  PostgreSQL (9 tables)                              │
│  User, Account, Session, VerificationToken,         │
│  Conversation, Message, ModelConfig,                │
│  SystemPrompt, AuditLog                             │
└─────────────────────────────────────────────────────┘
```

---

## Features (15 User Stories)

| US | Feature | Description |
|---|---|---|
| US-001 | GitHub OAuth Login | ผู้ใช้ login ผ่าน GitHub → database session |
| US-002 | Role-Based Access Control | 3 roles: ADMIN / TECH_LEAD / DEVELOPER แต่ละ role เข้าถึง endpoint ต่างกัน |
| US-003 | Send Message + AI Response | พิมพ์ข้อความ → AI ตอบแบบ real-time streaming (SSE) |
| US-004 | Conversation History | ดู/สร้าง/ลบ conversation, messages persist ใน DB |
| US-005 | Code Block Rendering | แสดง code block มี syntax highlight + ปุ่ม copy |
| US-006 | File Upload as Context | แนบไฟล์เป็น context ให้ AI (validate ขนาด 1MB) |
| US-007 | Multi-Model Selection | เลือก model จาก dropdown หรือใช้ auto routing |
| US-008 | Automatic Model Routing | จำแนกคำถาม (code/general) → route ไปยัง model ที่เหมาะ |
| US-009 | System Prompts | ADMIN/TECH_LEAD จัดการ system prompt (สูงสุด 5 active) |
| US-010 | Model Configuration | ADMIN enable/disable model, ตั้ง default (เฉพาะ free) |
| US-011 | Data Isolation | ผู้ใช้เห็นเฉพาะ conversation ของตัวเอง (ownership guard) |
| US-012 | Sensitive Data Detection | สแกนข้อความก่อนส่ง: API key, Thai ID, email, phone |
| US-013 | Audit Logging | บันทึกทุก action ไม่เก็บเนื้อหา prompt/response |
| US-014 | Secret Handling | API key อยู่ฝั่ง server เท่านั้น, env validator fail-fast |
| US-015 | Policy Disclosure | แสดงนโยบายข้อมูล + บันทึกการรับทราบ |

---

## API Endpoints (17)

### Authentication
| Method | Path | Access |
|---|---|---|
| GET/POST | `/api/auth/[...nextauth]` | Public |

### Chat
| Method | Path | Access |
|---|---|---|
| POST | `/api/chat` | DEVELOPER+ (SSE streaming) |

### Conversations
| Method | Path | Access |
|---|---|---|
| GET | `/api/conversations` | DEVELOPER+ (own only) |
| POST | `/api/conversations` | DEVELOPER+ |
| GET | `/api/conversations/:id` | DEVELOPER+ (own only) |
| DELETE | `/api/conversations/:id` | DEVELOPER+ (own only) |

### Models
| Method | Path | Access |
|---|---|---|
| GET | `/api/models` | DEVELOPER+ |
| PATCH | `/api/models/:modelId` | ADMIN |

### System Prompts
| Method | Path | Access |
|---|---|---|
| GET | `/api/system-prompts` | TECH_LEAD+ |
| POST | `/api/system-prompts` | TECH_LEAD+ |
| PATCH | `/api/system-prompts/:id` | TECH_LEAD+ |
| DELETE | `/api/system-prompts/:id` | TECH_LEAD+ |

### Users (Admin)
| Method | Path | Access |
|---|---|---|
| GET | `/api/users` | ADMIN |
| PATCH | `/api/users/:id` | ADMIN |
| DELETE | `/api/users/:id/sessions` | ADMIN |

### Policy & Audit
| Method | Path | Access |
|---|---|---|
| POST | `/api/users/me/acknowledge-policy` | DEVELOPER+ |
| GET | `/api/audit` | ADMIN |
| POST | `/api/audit/purge` | ADMIN |

### Operations
| Method | Path | Access |
|---|---|---|
| GET | `/api/health` | Public |

---

## Security & Governance

### Authentication
- GitHub OAuth → database session (not JWT)
- Session cookie: `next-auth.session-token`
- `isActive = false` → blocked immediately (even if session not expired)

### Authorization (3 Layers)
1. **Middleware** — check session cookie exists (edge runtime)
2. **Service guard** — `requireRole()` check against role hierarchy
3. **Ownership guard** — `requireOwnership()` scope all queries by userId

### Data Protection
| Mechanism | Purpose |
|---|---|
| SensitiveDataScanner | Pre-flight scan before sending to LLM |
| `import 'server-only'` | Prevent API key from reaching browser bundle |
| ConfigValidator | `exit(1)` with variable name (not value) if env missing |
| Pino redact | Scrub secrets/tokens/content from logs |
| `.gitleaks.toml` | Pre-commit hook blocks secret patterns |

### Audit
- Every chat request creates audit row (success/blocked/error/rate_limited)
- Never stores prompt/response content (PDPA compliance)
- Retention: 90 days (manual purge via admin API)

---

## Database Schema

### Entity Relationship

```
User (1) ──→ (N) Account         [cascade delete]
User (1) ──→ (N) Session         [cascade delete]
User (1) ──→ (N) Conversation    [cascade delete]
User (1) ──→ (N) AuditLog        [set null on delete]

Conversation (1) ──→ (N) Message [cascade delete]

ModelConfig       [standalone, unique modelId]
SystemPrompt      [standalone]
VerificationToken [standalone, required by NextAuth]
```

### Tables

| Table | Key Fields |
|---|---|
| User | id, email, role (ADMIN/TECH_LEAD/DEVELOPER), isActive, policyAcknowledgedAt |
| Account | userId, provider, providerAccountId, access_token, refresh_token |
| Session | sessionToken, userId, expires |
| Conversation | id, title, modelId, userId, updatedAt |
| Message | id, role (user/assistant), content, model, tokenCount, conversationId |
| ModelConfig | modelId (unique), name, contextLength, isEnabled, isDefault, pricing, category |
| SystemPrompt | id, name, content, isActive |
| AuditLog | id, userId (nullable), action, resource, result, model, tokenCount, metadata (JSON) |

---

## Free LLM Models (OpenRouter)

| Model | Category | Context | Default |
|---|---|---|---|
| `minimax/minimax-m3:free` | general | 1,000,000 | Yes |
| `z-ai/glm-5.2:free` | code | 256,000 | No |
| `thinkingmachines/inkling:free` | general | 1,000,000 | No |
| `nvidia/nemotron-3.5-content-safety:free` | guardrail | 128,000 | Disabled |

---

## Design System

### Color Palette (Light / Dark)

| Token | Light | Dark |
|---|---|---|
| `--color-primary` | #2563EB (blue-600) | #60A5FA (blue-400) |
| `--color-accent` | #7C3AED (violet-600) | #A78BFA (violet-400) |
| `--color-surface` | #FFFFFF | #1E293B |
| `--color-surface-alt` | #F8FAFC | #0F172A |
| `--color-text` | #0F172A | #F1F5F9 |
| `--color-border` | #E2E8F0 | #334155 |

### Typography
- **Sans**: Inter (OFL) — body, headings
- **Mono**: JetBrains Mono (OFL) — code blocks
- Scale: xs (12px) → 2xl (24px)

### Layout
- Container: 1280px max
- Sidebar: 280px (drawer on mobile)
- Header: 56px
- Responsive: mobile-first (640/768/1024/1280 breakpoints)

---

## Chat Pipeline (ChatOrchestrator)

```
User Message
    │
    ▼
┌─ Rate Limit (token bucket per-user) ─────→ 429 + audit
    │
    ▼
┌─ Sensitive Data Scan ─────────────────────→ 422 blocked + audit
    │
    ▼
┌─ Model Routing (auto or user-selected)
    │
    ▼
┌─ Acquire Concurrency Slot ────────────────→ 429 busy + audit
    │
    ▼
┌─ Create/Reuse Conversation
    │
    ▼
┌─ Persist User Message
    │
    ▼
┌─ Build Messages (system prompt + history + user)
    │
    ▼
┌─ Stream from OpenRouter (SSE)
    │
    ▼
┌─ Persist Assistant Message + token count
    │
    ▼
┌─ Write Audit Log (success)
    │
    ▼
Response (SSE stream to client)
```

---

## Correctness Properties (PBT)

| # | Property | Component |
|---|---|---|
| P1 | Scanner returns categories only, never the matched value | C8 |
| P2 | Scanner detects pattern regardless of surrounding text | C8 |
| P3 | Thai ID detected only when checksum is valid | C8 |
| P4 | Scanner is deterministic, independent of input length | C8 |
| P5 | Router always returns model in allowlist | C5 |
| P6 | Fallback chain has no duplicates and excludes primary | C5 |
| P7 | Token bucket never allows more than quota in window | C7 |
| P8 | Classifier is total function (never throws) | C5 |
| P9 | Message builder preserves order, prevents role injection | C3 |

---

## Integration Invariants

| # | Invariant | Verified By |
|---|---|---|
| I1 | User A cannot access User B's conversations | Ownership guard |
| I2 | DEVELOPER cannot access admin endpoints | RBAC middleware + guard |
| I3 | TECH_LEAD limited to system-prompts only | RBAC guard |
| I4 | Session revoke → next request unauthenticated | DELETE sessions |
| I5 | isActive=false → rejected even with valid session | signIn callback + guard |
| I6 | Active system prompts <= 5 under concurrency | Transaction/count check |
| I7 | Only one default model under concurrency | Transaction |
| I8 | Cannot enable model with pricing > 0 | Validation check |
| I9 | Audit log never contains prompt/response content | Schema design |
| I10 | Every chat path creates audit row | Orchestrator finally block |
| I11 | Delete conversation cascades messages | Prisma cascade |
| I12 | Delete user → audit userId becomes null | SetNull relation |
| I13 | OPENROUTER_API_KEY not in client bundle | `import 'server-only'` |
| I14 | Missing env → exit(1) with name, not value | ConfigValidator |

---

## Project Structure

```
ags-ai-chat/
├── docker-compose.yml
├── Dockerfile (multi-stage: deps/builder/runner/dev)
├── docker/entrypoint.sh
├── prisma/
│   ├── schema.prisma (9 models)
│   ├── migrations/
│   └── seed.ts (idempotent)
├── prisma.config.ts
├── src/
│   ├── app/
│   │   ├── layout.tsx (root + theme anti-FOUC)
│   │   ├── login/page.tsx
│   │   ├── (chat)/page.tsx (main chat UI)
│   │   ├── (admin)/admin/{models,prompts,users,audit}/page.tsx
│   │   └── api/ (17 route handlers)
│   ├── components/
│   │   ├── ui/ (Button, Input, Textarea, Select, Badge, Dialog, Skeleton, ThemeToggle)
│   │   └── chat/ (AppShell, Header, Sidebar, MessageThread, Composer, CodeBlock, ModelSelector)
│   ├── hooks/ (useChatStream, useConversations, useTheme)
│   ├── lib/
│   │   ├── auth/ (options, session, guards)
│   │   ├── config/env.ts (C14 validator)
│   │   ├── db.ts (Prisma singleton + driver adapter)
│   │   ├── errors.ts (typed + HTTP mapping)
│   │   ├── logger.ts (pino + redact)
│   │   ├── providers/openrouter/ (client, stream, types)
│   │   └── services/ (chat, conversation, model-router, rate-limit, sensitive-data, audit)
│   ├── middleware.ts (session check)
│   └── styles/globals.css (design tokens + dark mode)
├── tests/unit/ (3 test files, 14 tests)
├── .env.example (17 variables)
├── .gitleaks.toml
└── .gitattributes
```

---

## Running the Project

### Prerequisites
- Docker Desktop (WSL 2 backend on Windows)
- Node.js 24
- GitHub OAuth App (callback: `http://localhost:3000/api/auth/callback/github`)
- OpenRouter account + free API key

### Quick Start
```bash
# 1. Clone and setup
cp .env.example .env
# Fill in: GITHUB_ID, GITHUB_SECRET, NEXTAUTH_SECRET, OPENROUTER_API_KEY

# 2. Start database
docker compose up postgres -d

# 3. Install + migrate + seed
npm install --legacy-peer-deps
npx prisma generate
npx prisma migrate dev
npx prisma db seed

# 4. Run
npm run dev
# Open http://localhost:3000
```

### Useful Commands
```bash
npm run dev          # Development server
npm run build        # Production build
npm run test         # Run all tests
npx prisma studio   # Database GUI
docker compose up    # Full stack (app + postgres)
```

---

## Testing

| Type | Framework | Command | Coverage |
|---|---|---|---|
| Unit | Vitest | `npm run test:unit` | Scanner, Classifier, RateLimiter |
| Integration | Vitest + DB | `npm run test:integration` | API endpoints + invariants |
| Property-based | fast-check | `npm run test:properties` | P1-P9 |
| E2E | Playwright | `npm run test:e2e` | Core flow (optional) |

---

## Known Limitations

| # | Limitation | Impact |
|---|---|---|
| 1 | Rate limiter in-memory | Resets on restart, not shared across instances |
| 2 | No data export/deletion | PDPA gap — must add before production |
| 3 | Data residency unknown | OpenRouter routes to various providers |
| 4 | Free tier rate limits | External constraint, unpredictable |
| 5 | OAuth-only auth | Users without GitHub account cannot access |
| 6 | No real-time sync | Multiple tabs don't sync conversation list |

---

## Post-Workshop Cleanup (Required)

1. **Revoke OpenRouter API key** at https://openrouter.ai/keys
2. **Delete GitHub OAuth App** at https://github.com/settings/developers
3. **Clear `.env`** values or delete the file
4. **Check git history** for accidental key commits
5. **Stop Docker** containers: `docker compose down -v`

---

## Commits History

| # | Message | What |
|---|---|---|
| 1 | `chore(setup): initialize git repository` | .gitignore, .gitattributes |
| 2 | `feat(ui): scaffold Next.js + design system + chat UI` | Full frontend with mock |
| 3 | `chore(infra): ESLint, gitleaks, Docker, Prisma schema` | Infrastructure |
| 4 | `feat(backend): server foundation + guardrails + OpenRouter` | Core backend logic |
| 5 | `feat(db): Prisma v7 migration + seed + driver adapter` | Database ready |
| 6 | `feat(auth): GitHub OAuth login (smoke test passed)` | Auth end-to-end |
| 7 | `feat(chat): real SSE chat pipeline with OpenRouter` | AI streaming works |
| 8 | `fix(chat): connect real API + fix middleware` | Integration fix |
| 9 | `feat(history): conversation APIs + sidebar from DB` | History feature |
| 10 | `feat(admin): all 17 API endpoints + admin UI` | Admin complete |
| 11 | `test(unit): scanner, classifier, rate limiter tests` | 14 tests passing |
| 12 | `feat(theme): dark mode / light mode toggle` | Theme support |

---

*Generated: 2025-08-25 | AI-DLC Workflow (aidlc) | Kiro IDE*
