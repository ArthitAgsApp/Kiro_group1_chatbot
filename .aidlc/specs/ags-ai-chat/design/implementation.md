# Implementation

## Code Organization

- **Architecture pattern**: Layered ภายใน Next.js app เดียว — Route Handler → Service → Repository → Prisma/Provider (D3-2, D3-10)
- **Repository type**: Single repo, single package ไม่มี workspace tooling (D3-1 — แก้จาก monorepo ตาม validation)
- **Shared types**: Zod schema ใน `src/lib/**/schemas.ts` เข้าถึงด้วย path alias `@/` ทั้ง client และ server

### Directory structure

```
ags-ai-chat/
├── docker-compose.yml            # app + postgres (2 services)
├── Dockerfile                    # multi-stage: deps → builder → runner + dev target
├── docker/
│   └── entrypoint.sh             # wait-for-db → migrate deploy → seed → start
├── .env.example                  # ทุก variable พร้อม placeholder ปลอดภัย
├── .gitattributes                # บังคับ LF สำหรับ *.sh, Dockerfile (Windows CRLF guard)
├── .gitignore                    # .env, node_modules, .next
├── .gitleaks.toml                # secret scanning config (D3-13)
├── next.config.ts
├── tsconfig.json                 # paths: { "@/*": ["./src/*"] }
├── vitest.config.ts
├── playwright.config.ts
├── package.json
│
├── prisma/
│   ├── schema.prisma             # generator = prisma-client-js (pinned — ดู Risk)
│   ├── migrations/
│   └── seed.ts                   # ModelConfig + SystemPrompt + bootstrap admin
│
├── src/
│   ├── middleware.ts             # C2 ชั้น 1 — route-level RBAC
│   │
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── login/page.tsx
│   │   ├── (chat)/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx
│   │   │   └── [conversationId]/page.tsx
│   │   ├── (admin)/admin/
│   │   │   ├── layout.tsx
│   │   │   ├── users/page.tsx
│   │   │   ├── models/page.tsx
│   │   │   ├── prompts/page.tsx
│   │   │   └── audit/page.tsx
│   │   └── api/
│   │       ├── auth/[...nextauth]/route.ts
│   │       ├── chat/route.ts                    # SSE
│   │       ├── conversations/route.ts
│   │       ├── conversations/[id]/route.ts
│   │       ├── models/route.ts
│   │       ├── models/[modelId]/route.ts
│   │       ├── system-prompts/route.ts
│   │       ├── system-prompts/[id]/route.ts
│   │       ├── users/route.ts
│   │       ├── users/[id]/route.ts
│   │       ├── users/[id]/sessions/route.ts
│   │       ├── users/me/acknowledge-policy/route.ts
│   │       ├── audit/route.ts
│   │       ├── audit/purge/route.ts
│   │       └── health/route.ts
│   │
│   ├── lib/
│   │   ├── config/env.ts                        # C14 — Zod env validation
│   │   ├── db.ts                                # Prisma singleton
│   │   ├── errors.ts                            # typed errors + HTTP mapping
│   │   ├── logger.ts                            # pino + requestId
│   │   │
│   │   ├── auth/
│   │   │   ├── options.ts                       # C1 NextAuthOptions
│   │   │   ├── callbacks.ts                     # signIn / session
│   │   │   ├── session.ts                       # auth() helper
│   │   │   └── guards.ts                        # C2 requireRole/Ownership/Active
│   │   │
│   │   ├── providers/openrouter/
│   │   │   ├── client.ts                        # C6 — 'server-only'
│   │   │   ├── stream.ts
│   │   │   ├── models.ts
│   │   │   ├── errors.ts
│   │   │   └── types.ts
│   │   │
│   │   └── services/
│   │       ├── chat/                            # C3
│   │       │   ├── orchestrator.ts
│   │       │   ├── message-builder.ts
│   │       │   ├── sse.ts
│   │       │   └── schemas.ts
│   │       ├── conversation/                    # C4
│   │       │   ├── service.ts  repository.ts  schemas.ts
│   │       ├── model-router/                    # C5
│   │       │   ├── router.ts  classifier.ts  schemas.ts
│   │       ├── model-config/                    # C10
│   │       │   ├── service.ts  repository.ts  schemas.ts
│   │       ├── rate-limit/                      # C7
│   │       │   ├── token-bucket.ts  concurrency.ts  config.ts
│   │       ├── sensitive-data/                  # C8
│   │       │   ├── scanner.ts  patterns.ts  types.ts
│   │       ├── system-prompt/                   # C9
│   │       │   ├── service.ts  repository.ts  schemas.ts
│   │       └── audit/                           # C11
│   │           ├── logger.ts  repository.ts  schemas.ts
│   │
│   ├── components/
│   │   ├── chat/                                # C12
│   │   ├── admin/                               # C13
│   │   ├── policy/                              # C16
│   │   └── ui/                                  # primitives (button, dialog, table)
│   │
│   ├── hooks/
│   │   ├── useConversations.ts  useChatStream.ts  useModels.ts
│   ├── stores/
│   │   └── chat-store.ts
│   └── styles/
│       └── globals.css                          # Tailwind + design tokens
│
└── tests/
    ├── unit/
    ├── integration/
    ├── properties/                              # PBT (D3-15)
    └── e2e/
```

### Module boundaries

| กฎ | บังคับด้วย |
|---|---|
| Route handler ห้ามมี business logic — เรียก service เท่านั้น | code review + ขนาดไฟล์ (ควร < 40 บรรทัด) |
| Service ห้าม import จาก `app/` | ESLint `no-restricted-imports` |
| Repository เป็นชั้นเดียวที่ import `db.ts` | ESLint `no-restricted-imports` |
| `providers/openrouter/client.ts` ห้ามถูก import จาก client component | `import 'server-only'` → build fail |
| Component ใน `components/` ห้าม import service ตรง — ผ่าน hook/API เท่านั้น | ESLint |

### Naming conventions

| สิ่ง | รูปแบบ | ตัวอย่าง |
|---|---|---|
| ตัวแปร / ฟังก์ชัน | camelCase | `resolveModel`, `promptTokens` |
| Class / Component / Type | PascalCase | `ChatOrchestrator`, `MessageBubble`, `ResolvedRoute` |
| Constant | UPPER_SNAKE_CASE | `MAX_ATTACHMENT_BYTES`, `DEFAULT_PAGE_SIZE` |
| Private method | นำหน้าด้วย `_` | `_buildFallbackChain` |
| ไฟล์ component | PascalCase.tsx | `ModelSelector.tsx` |
| ไฟล์อื่น | kebab-case.ts | `message-builder.ts`, `token-bucket.ts` |
| Zod schema | camelCase + `Schema` | `sendMessageSchema` |
| Prisma model | PascalCase เอกพจน์ | `Conversation`, `AuditLog` |
| ไฟล์ test | `*.test.ts` / `*.properties.test.ts` / `*.spec.ts` (E2E) | |

---

## Technology Stack

### Key dependencies (pinned — ดู decisions-design.md § Version Map)

**Runtime**
```
node            24-alpine
postgres        17-alpine        ⚠️ unverified — ยืนยันตอน implement
```

**Production dependencies**
```
next                        16.3.2
react                       19.2.8
react-dom                   19.2.8
next-auth                   4.24.15
@next-auth/prisma-adapter   1.0.7      ⚠️ ดู Risk
@prisma/client              7.9.1
openai                      7.5.0
zod                         4.4.3
@tanstack/react-query       5.102.3
zustand                     5.0.15
pino                        10.3.1
tailwindcss                 4.3.3
```

**Dev dependencies**
```
typescript                  5.9.2      (ไม่ใช่ 7.0.2 — ดู Version Map)
prisma                      7.9.1
vitest                      4.1.11
@playwright/test            latest ที่เข้ากับ Next 16   ⚠️ resolve ตอน implement
fast-check                  4.9.0
msw                         resolve ตอน implement
pino-pretty                 resolve ตอน implement
eslint / prettier           resolve ตอน implement
```

> ทุกเวอร์ชันต้อง pin แบบ exact (ไม่ใช้ `^` หรือ `~`) ตาม security policy เรื่อง dependency

### ⚠️ Risk: Prisma adapter compatibility

`@next-auth/prisma-adapter@1.0.7` เผยแพร่ปี 2023 ระบุ peer `@prisma/client >=2.26.0 || >=3` ขณะที่เราใช้ 7.9.1

**สิ่งที่ตรวจแล้ว**: `@prisma/client@7.9.1` ยัง export entry `.` → `./default.js` พร้อม types ตามเดิม และ adapter เรียกเฉพาะ delegate CRUD (`user.create`, `account.findUnique`, `session.delete` ฯลฯ) ซึ่งเป็น stable API → **น่าจะทำงานได้**

**สิ่งที่ยังไม่ได้ตรวจ**: ยังไม่ได้รันจริง

**Mitigation**
1. `schema.prisma` ใช้ `generator client { provider = "prisma-client-js" }` — pin generator เดิมไว้เพื่อให้ import path `@prisma/client` คงเดิม
2. **Task แรกของ implementation**: smoke test adapter — login ด้วย GitHub จริงแล้วยืนยันว่ามี row ใน `User`, `Account`, `Session` ครบ **ก่อน** ทำ feature อื่น
3. Fallback ถ้าไม่ผ่าน: เขียน custom adapter (interface มีประมาณ 12 method) หรือย้ายไป Auth.js v5 + `@auth/prisma-adapter`

---

## Development Setup

### Prerequisites

| สิ่งที่ต้องมี | เวอร์ชัน | หมายเหตุ |
|---|---|---|
| Docker Desktop | ล่าสุด | ต้องเปิด WSL 2 backend บน Windows |
| Git | ล่าสุด | |
| GitHub OAuth App | — | ต้อง register ก่อน (ดู integration.md) |
| OpenRouter account + API key | — | free tier |
| Node.js 24 | 24.x | เฉพาะกรณีรันนอก container |

### Setup commands (จาก fresh clone)

```bash
# 1. คัดลอกและกรอก env
cp .env.example .env
# แก้ .env: GITHUB_ID, GITHUB_SECRET, OPENROUTER_API_KEY, NEXTAUTH_SECRET, BOOTSTRAP_ADMIN_EMAIL

# 2. generate NEXTAUTH_SECRET
openssl rand -base64 32

# 3. ขึ้นทั้ง stack (entrypoint จะ migrate + seed ให้เอง)
docker compose up --build

# 4. เปิด http://localhost:3000 → Sign in with GitHub
```

**คำสั่งที่ใช้บ่อย**

```bash
docker compose logs -f app                              # ดู log
docker compose exec app npx prisma studio               # เปิด Prisma Studio
docker compose exec app npx prisma migrate dev --name x # สร้าง migration ใหม่
docker compose exec app npm run test                    # รัน unit + integration
docker compose down -v                                  # ล้างทั้ง volume (reset DB)
```

### Environment variables

| Variable | Required | Sensitive | ตัวอย่าง (placeholder) | คำอธิบาย |
|---|:---:|:---:|---|---|
| `DATABASE_URL` | ✅ | ✅ | `postgresql://ags:changeme@postgres:5432/ags_chat` | Prisma connection string |
| `NEXTAUTH_URL` | ✅ | — | `http://localhost:3000` | base URL สำหรับ OAuth callback |
| `NEXTAUTH_SECRET` | ✅ | ✅ | `<openssl rand -base64 32>` | เข้ารหัส session token |
| `GITHUB_ID` | ✅ | — | `Iv1.xxxxxxxxxxxxxxxx` | OAuth App Client ID |
| `GITHUB_SECRET` | ✅ | ✅ | `<github client secret>` | OAuth App Client Secret |
| `OPENROUTER_API_KEY` | ✅ | ✅ | `sk-or-v1-xxxxxxxx` | **backend only** — ห้าม prefix `NEXT_PUBLIC_` |
| `BOOTSTRAP_ADMIN_EMAIL` | ✅ | — | `admin@example.com` | email ที่จะได้ role ADMIN ตอน seed |
| `APP_URL` | — | — | `http://localhost:3000` | ใช้เป็น `HTTP-Referer` ให้ OpenRouter |
| `LOG_LEVEL` | — | — | `info` | pino level |
| `RATE_LIMIT_PER_USER` | — | — | `20` | คำขอต่อ window |
| `RATE_LIMIT_WINDOW_MS` | — | — | `300000` | window 5 นาที |
| `MAX_CONCURRENT_LLM_CALLS` | — | — | `5` | global concurrency cap |
| `MAX_ATTACHMENT_BYTES` | — | — | `1048576` | 1MB (US-006) |
| `AUDIT_RETENTION_DAYS` | — | — | `90` | US-013 |
| `WATCHPACK_POLLING` | — | — | `true` | **จำเป็นบน Windows** — HMR ผ่าน bind mount |

> `.env` อยู่ใน `.gitignore` แล้ว · `.env.example` มีเฉพาะ placeholder ไม่มีค่าจริง · C14 ConfigValidator จะ exit(1) พร้อมชื่อ variable ที่ขาดโดยไม่พิมพ์ค่า (US-014)

---

## Docker Compose

```yaml
services:
  postgres:
    image: postgres:17-alpine
    environment:
      POSTGRES_USER: ags
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-changeme}
      POSTGRES_DB: ags_chat
    ports: ["5432:5432"]
    volumes: ["pgdata:/var/lib/postgresql/data"]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ags -d ags_chat"]
      interval: 5s
      timeout: 3s
      retries: 10

  app:
    build:
      context: .
      target: dev
    env_file: .env
    ports: ["3000:3000"]
    depends_on:
      postgres:
        condition: service_healthy     # กัน app start ก่อน DB พร้อม
    volumes:
      - ./src:/app/src                 # bind mount เฉพาะ source
      - ./prisma:/app/prisma
      - node_modules:/app/node_modules # named volume — เร็วกว่า bind mount บน Windows
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://localhost:3000/api/health"]
      interval: 15s
      timeout: 5s
      retries: 5
      start_period: 40s

volumes:
  pgdata:
  node_modules:
```

### Entrypoint sequence

```bash
#!/bin/sh
set -e
npx prisma migrate deploy      # apply migrations
npx prisma db seed             # idempotent — upsert เท่านั้น
exec npm run dev               # หรือ npm start ใน target=runner
```

### Windows + Docker Desktop notes

| ประเด็น | ผลกระทบ | วิธีจัดการในดีไซน์นี้ |
|---|---|---|
| Bind mount ช้า | `node_modules` บน bind mount ทำให้ build/HMR ช้ามาก | named volume `node_modules` แยกออกจาก bind mount |
| File watching ไม่ทำงาน | HMR ไม่เห็นการแก้ไฟล์ | `WATCHPACK_POLLING=true` |
| Line endings | CRLF ทำให้ `entrypoint.sh` พัง | `.gitattributes` บังคับ LF สำหรับ `*.sh`, `Dockerfile` |
| Port ชน | 3000/5432 อาจถูกใช้อยู่ | ระบุ mapping ชัดใน compose + จดใน README |
| DB ยังไม่พร้อม | app crash ตอน `up` ครั้งแรก | `healthcheck` + `depends_on: service_healthy` |
| Migration timing | app รับ traffic ก่อน schema พร้อม | migrate ใน entrypoint ก่อน start |
| `.env` ไม่ถูกอ่าน | secret เป็น undefined | `env_file: .env` + C14 fail-fast |

---

## Testing

| ระดับ | Framework | คำสั่ง | ครอบคลุม |
|---|---|---|---|
| Unit | Vitest 4.1.11 | `npm run test:unit` | service logic, classifier, scanner, token bucket, message-builder |
| Integration | Vitest + Prisma + DB จริง (`ags_chat_test`) | `npm run test:integration` | repository + service + Prisma, RBAC, data isolation |
| Property-based | fast-check 4.9.0 | `npm run test:properties` | sensitive data patterns, model routing invariants (ดู correctness.md) |
| E2E | Playwright | `npm run test:e2e` | core flow: login (session ที่ seed) → chat → history |
| ทั้งหมด | | `npm run test` | unit + integration + properties |
| Coverage | Vitest v8 | `npm run test:coverage` | |

**Coverage target**: 80% บน `src/lib/services/**` และ `src/lib/auth/**` (ชั้นที่มี business logic และ security invariant) — ไม่ตั้งเป้าบน `components/` ใน MVP

**Test database**: container `postgres` เดียวกัน แต่แยก database `ags_chat_test` — migrate ก่อนรัน, truncate ทุกตารางระหว่าง test เพื่อ isolation

รายละเอียดเพิ่มเติมอยู่ใน `testing-strategy.md`

---

## Secret Scanning (D3-13)

| ชั้น | เครื่องมือ | เมื่อไหร่ |
|---|---|---|
| Pre-commit | gitleaks | ก่อน commit ทุกครั้ง |
| CI | gitleaks | ทุก push / PR |

`.gitleaks.toml` ต้องครอบคลุมอย่างน้อย: OpenRouter key (`sk-or-v1-`), GitHub token (`ghp_`, `github_pat_`), generic high-entropy string, PostgreSQL connection string ที่มี password

> **Post-workshop cleanup (บังคับ)**: revoke/rotate `OPENROUTER_API_KEY` และลบ GitHub OAuth App ที่ใช้ใน workshop — key ที่แจกใน workshop ถือว่า exposed แล้ว
