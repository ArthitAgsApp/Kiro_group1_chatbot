# Tasks Decisions (D4)

## Context Summary

**Feature**: ags-ai-chat โ€” AGS AI Developer Assistant (Enterprise LLM Gateway & Web Chat)
**Mode**: comprehensive ยท Greenfield ยท เธ เธฒเธฉเธฒเนเธ—เธข
**Design status**: approved

| เธเธญเธเน€เธเธ•เธเธฒเธ design | เธเธณเธเธงเธ |
|---|---|
| User stories | 15 (US-001โ€ฆUS-015) |
| Components | 16 (C1โ€“C16) |
| Entities | 9 |
| API endpoints | 17 |
| External integrations | 2 (OpenRouter free tier, GitHub OAuth) |
| PBT properties | 9 (P1โ€“P9) |
| Integration invariants | 14 (I1โ€“I14) |

**Stack (เธเธฒเธ D3 + version map)**: Next.js 16.3.2 / React 19.2.8 / TypeScript 5.9.2 / Node 24-alpine / PostgreSQL 17-alpine / Prisma 7.9.1 / NextAuth 4.24.15 + GitHub OAuth / openai SDK 7.5.0 (baseURL โ’ OpenRouter) / Zod 4.4.3 / TanStack Query 5.102.3 + Zustand 5.0.15 / pino 10.3.1 / Vitest 4.1.11 + fast-check 4.9.0 + Playwright + MSW / Tailwind 4.3.3 / Docker Compose 2 containers

**เธเนเธญเธเธณเธเธฑเธ”เธ—เธตเนเธกเธตเธเธฅเธ•เนเธญเธเธฒเธฃเธเธฑเธ” task (เธเธฒเธ workspace policy `hands-on-project`)**:
1. เธฅเธณเธ”เธฑเธ wave เธเธฑเธเธเธฑเธ: Setup โ’ Core FE + mock `.json` โ’ FE + backend เธเธฃเธดเธ โ’ เธชเนเธงเธเธ—เธตเนเน€เธซเธฅเธทเธญ โ’ test/verify โ’ deploy (optional)
2. เธซเธขเธธเธ”เธฃเธญเธเธนเนเนเธเนเธขเธทเธเธขเธฑเธเน€เธกเธทเนเธญเธเธเนเธ•เนเธฅเธฐ wave
3. เธเนเธฒเธก decomposition (เนเธกเนเธเธญเธข unit)
4. Definition of Done = dev server เธฃเธฑเธเนเธ”เนเธเธฃเธดเธ + เธ—เธธเธ flow เธ•เธฒเธก scope เนเธเนเธเธฒเธเนเธ”เนเธเธฃเธดเธ

**เธเนเธญเธเธณเธเธฑเธ”เธเธฒเธ policy `design-system-policies`**: เธเนเธญเธ implement UI เธ•เนเธญเธเธกเธต `.kiro/steering/design-system.md` + เนเธเธฅเน `.css` token เธเนเธญเธ (เธขเธฑเธเนเธกเนเนเธ”เนเธชเธฃเนเธฒเธ)

**Risk เธ—เธตเนเธ•เนเธญเธเธเธฑเธ”เธเธฒเธฃเนเธ task เธเนเธงเธเธ•เนเธ**:
- Risk #1 โ€” `@next-auth/prisma-adapter@1.0.7` (2023) เธขเธฑเธเนเธกเนเนเธ”เนเธ—เธ”เธชเธญเธเธเธฑเธ Prisma 7.9.1
- Risk #2 โ€” version เธ—เธตเนเธขเธฑเธ unverified: `postgres:17-alpine`, Playwright, MSW, pino-pretty

---

## Decision Questions

### D4-1: Task Breakdown Strategy
**Question**: เธเธฐเนเธ•เธ task เธ”เนเธงเธขเธเธฅเธขเธธเธ—เธเนเนเธ”เน€เธเนเธเธซเธฅเธฑเธ เนเธ”เธขเธ—เธตเนเธขเธฑเธเน€เธเธฒเธฃเธเธฅเธณเธ”เธฑเธ wave เธเธฑเธเธเธฑเธเธเธญเธ policy (Setup โ’ FE+mock โ’ FE+backend โ’ โ€ฆ)

- 1) **Layer-by-layer เธ เธฒเธขเนเธ wave** โ€” Wave 2 เธ—เธณ UI เธ—เธฑเนเธเธซเธกเธ”เธ”เนเธงเธข mock, Wave 3 เธ—เธณ backend เธ—เธฑเนเธเธซเธกเธ”เนเธฅเนเธงเธชเธฅเธฑเธ data source. เธ•เธฃเธเธเธฑเธเธฅเธณเธ”เธฑเธ policy เธ•เธฃเธเธ•เธฑเธงเธ—เธตเนเธชเธธเธ” เนเธ•เน user value เน€เธ•เนเธกเธฃเธนเธเนเธเธเน€เธเธดเธ”เธเนเธฒ (เธ•เนเธญเธเธเธ Wave 3 เธเนเธญเธ) **(Recommended)**
- 2) **Vertical slice เธ เธฒเธขเนเธ wave** โ€” เนเธ•เนเธฅเธฐ task เธ•เธฑเธ”เธเธงเธฒเธเธ—เธธเธ layer (เน€เธเนเธ "เธชเนเธ message + stream + persist"). เนเธ”เน feature เธ—เธตเน demo เนเธ”เนเน€เธฃเนเธง เนเธ•เนเธเธฑเธ”เธเธฑเธเธเนเธญเธเธฑเธเธเธฑเธ "FE+mock เธเนเธญเธ backend" เน€เธเธฃเธฒเธฐ slice เธ•เนเธญเธเนเธ•เธฐ backend เธ•เธฑเนเธเนเธ•เนเธ•เนเธ
- 3) **Feature-by-feature** โ€” เธเธฑเธ”เธเธฅเธธเนเธกเธ•เธฒเธก domain (auth / chat / history / admin / audit) เนเธฅเนเธงเนเธเนเธ•เนเธฅเธฐ domain เธ—เธณ FE เธเนเธญเธ backend. เธญเนเธฒเธเธเนเธฒเธขเน€เธเธดเธเธเธธเธฃเธเธดเธ เนเธ•เนเธกเธต dependency เธเนเธฒเธก domain เธเนเธญเธเธเนเธฒเธเธกเธฒเธ (auth เน€เธเนเธ prerequisite เธ—เธธเธเธญเธขเนเธฒเธ)
- 4) Other (please specify): _______

**Answer**: 1) Layer-by-layer ภายใน wave — Wave 2 ทำ UI ทั้งหมดด้วย mock, Wave 3 ทำ backend แล้วสลับ data source

---

### D4-2: Implementation Approach (เธฅเธณเธ”เธฑเธ test เธเธฑเธ code)
**Question**: เธเธฐเน€เธเธตเธขเธ test เธชเธฑเธกเธเธฑเธเธเนเธเธฑเธ implementation เธญเธขเนเธฒเธเนเธฃ เนเธ”เธขเธ—เธตเน policy เธญเธเธธเธเธฒเธ•เนเธซเนเน€เธฅเธทเนเธญเธ test/verify เนเธเธ—เนเธฒเธขเนเธ”เน

- 1) **Test-after** โ€” implement เธเนเธญเธ เนเธฅเนเธงเน€เธเธตเธขเธ test เธ•เธฒเธกเนเธเธเนเธงเธ wave เธ—เนเธฒเธข. เน€เธฃเนเธงเธ—เธตเนเธชเธธเธ”เนเธเธเธฃเธดเธเธ— workshop เนเธฅเธฐเธ•เธฃเธเธเธฑเธ policy เธ—เธตเนเนเธซเน test เน€เธเนเธเธฅเธณเธ”เธฑเธ 5 **(Recommended)**
- 2) **TDD เธ—เธฑเนเธเนเธเธฃเน€เธเธเธ•เน** โ€” เน€เธเธตเธขเธ test เธเนเธญเธเธ—เธธเธ component. เธเธธเธ“เธ เธฒเธเธ”เธตเธ—เธตเนเธชเธธเธ” เนเธ•เนเธ—เธณเนเธซเนเธเธณเธเธงเธ task เน€เธเธทเธญเธเน€เธ—เนเธฒเธ•เธฑเธงเนเธฅเธฐเธเนเธฒเธฅเธเธกเธฒเธเนเธเธเธฃเธดเธเธ— workshop
- 3) **TDD เน€เธเธเธฒเธฐเธเธธเธ”เน€เธชเธตเนเธขเธ** โ€” เนเธเน test-first เน€เธเธเธฒเธฐ 9 PBT properties + sensitive-data scanner + rate limiter (เธเธธเธ”เธ—เธตเน correctness เธชเธณเธเธฑเธเนเธฅเธฐ logic เธฅเนเธงเธ) เธ—เธตเนเน€เธซเธฅเธทเธญ test-after
- 4) Other (please specify): _______

**Answer**: 1) Test-after — implement ก่อน แล้วเขียน test ตามในช่วง wave ท้าย

---

### D4-3: Component Priority โ€” เธเธธเธ”เน€เธฃเธดเนเธกเธเธญเธ Wave 2
**Question**: Wave 2 (FE + mock data) เธเธงเธฃเน€เธฃเธดเนเธกเธเธฒเธ component เธเธฅเธธเนเธกเนเธ”เธเนเธญเธ

- 1) **Design system + layout shell เธเนเธญเธ** โ€” เธชเธฃเนเธฒเธ token `.css` + `design-system.md` + Header/Sidebar/Layout เนเธฅเนเธงเธเธถเธเธ—เธณเธซเธเนเธฒเธเธญ. เธเธฑเธเธเธฑเธเนเธ”เธข design-system-policies เธญเธขเธนเนเนเธฅเนเธง เนเธฅเธฐเธ—เธณเนเธซเนเธซเธเนเธฒเธเธญเธ–เธฑเธ”เนเธเธชเธกเนเธณเน€เธชเธกเธญ **(Recommended)**
- 2) **เธซเธเนเธฒ chat เธเนเธญเธ** โ€” เธ—เธณ core UX เธ—เธตเนเธชเธณเธเธฑเธเธ—เธตเนเธชเธธเธ”เธเนเธญเธ เนเธฅเนเธงเธเนเธญเธขเธ–เธญเธข layout/token เธ•เธฒเธกเธซเธฅเธฑเธ. เน€เธซเนเธเธเธญเธเน€เธฃเนเธงเนเธ•เนเน€เธชเธตเนเธขเธ rework เน€เธเธฃเธฒเธฐ token เธขเธฑเธเนเธกเนเธเธดเนเธ
- 3) **Auth flow เธเนเธญเธ** โ€” เธ—เธณเธซเธเนเธฒ sign-in + session guard เธเนเธญเธ. เนเธ•เน Wave 2 เนเธเน mock เธขเธฑเธเนเธกเนเธ•เนเธญ GitHub OAuth เธเธฃเธดเธ เธเธถเธเนเธ”เนเธเธฃเธฐเนเธขเธเธเนเธเธณเธเธฑเธ”
- 4) Other (please specify): _______

**Answer**: 1) Design system + layout shell ก่อน — token .css + design-system.md + Header/Sidebar/Layout

---

### D4-4: Mock Data Strategy (Wave 2)
**Question**: Wave 2 เธเธฐเธเธณเธฅเธญเธเธเนเธญเธกเธนเธฅเธญเธขเนเธฒเธเนเธฃเนเธซเนเธชเธฅเธฑเธเนเธ backend เธเธฃเธดเธเนเธ Wave 3 เนเธ”เนเนเธ”เธขเนเธเนเธเนเธญเธขเธ—เธตเนเธชเธธเธ”

- 1) **เนเธเธฅเน `.json` + data-access module เธ—เธตเนเธกเธต interface เน€เธ”เธตเธขเธงเธเธฑเธเธเธญเธเธเธฃเธดเธ** โ€” Wave 3 เน€เธเธฅเธตเนเธขเธเนเธเน implementation เธเนเธฒเธเนเธ module เน€เธ”เธตเธขเธง UI เนเธกเนเธ•เนเธญเธเนเธเน เธ•เธฃเธเธ•เธฒเธก policy เธ—เธตเนเธฃเธฐเธเธธ `.json` **(Recommended)**
- 2) **MSW intercept HTTP** โ€” mock เธ—เธตเนเธฃเธฐเธ”เธฑเธ network เธ•เธฒเธก api-spec เธ—เธณเนเธซเน UI เน€เธฃเธตเธขเธ `fetch` เธเธฃเธดเธเธ•เธฑเนเธเนเธ•เน Wave 2. เน€เธเธตเธขเธเธเธงเนเธฒเนเธ•เนเธ•เนเธญเธเธ•เธฑเนเธ MSW เธเนเธญเธ เนเธฅเธฐ MSW version เธขเธฑเธ unverified
- 3) **Hardcode เนเธ component** โ€” เน€เธฃเนเธงเธชเธธเธ” เนเธ•เน Wave 3 เธ•เนเธญเธเนเธเนเธ—เธธเธเนเธเธฅเน เธเธฑเธ”เธเธฑเธ minimal-engineering เนเธเธฃเธฐเธขเธฐเธขเธฒเธง
- 4) Other (please specify): _______

**Answer**: 1) ไฟล์ .json + data-access module ที่มี interface เดียวกับของจริง

---

### D4-5: Integration Strategy โ€” OpenRouter & GitHub OAuth
**Question**: เธเธฐเธเธฑเธ”เธเธฒเธฃ external dependency 2 เธ•เธฑเธงเธเธตเนเธ•เธญเธ develop เธญเธขเนเธฒเธเนเธฃ

- 1) **เธ•เนเธญเธเธญเธเธเธฃเธดเธเธ•เธฑเนเธเนเธ•เน Wave 3 + เธกเธต mock fallback** โ€” เนเธเน OpenRouter key เธเธฃเธดเธเนเธฅเธฐ GitHub OAuth App เธเธฃเธดเธ เนเธ•เนเธกเธต flag เนเธซเนเธชเธฅเธฑเธเน€เธเนเธ mock เนเธ”เนเน€เธกเธทเนเธญ rate limit เธเธ. เน€เธเธญเธเธฑเธเธซเธฒเธเธฃเธดเธเน€เธฃเนเธง (SSE, rate limit, OAuth callback) เธเธถเนเธเน€เธเนเธเธเธธเธ”เธ—เธตเน mock เธซเธฅเธญเธเนเธกเนเนเธ”เน **(Recommended)**
- 2) **Mock เธ—เธฑเนเธเธซเธกเธ”เธเธเธ–เธถเธ wave เธ—เนเธฒเธข** โ€” เธเธฅเธญเธ”เธ เธฑเธขเธเธฒเธ rate limit เนเธฅเธฐเนเธกเนเธ•เนเธญเธเธ•เธฑเนเธ OAuth App เนเธ•เนเน€เธชเธตเนเธขเธเน€เธเธญเธเธฑเธเธซเธฒ integration เธ•เธญเธเนเธเธฅเนเธเธ เธเธถเนเธเนเธเนเธขเธฒเธ
- 3) **เธ•เนเธญเธเธญเธเธเธฃเธดเธเธ—เธฑเนเธเธซเธกเธ” เนเธกเนเธกเธต mock** โ€” เธเนเธฒเธขเธชเธธเธ”เน€เธเธดเธเนเธเนเธ” เนเธ•เนเน€เธกเธทเนเธญ free tier เธเธ rate limit เธเธฐ block เธเธฒเธ dev เธ—เธฑเนเธเธซเธกเธ”
- 4) Other (please specify): _______

**Answer**: 1) ต่อของจริงตั้งแต่ Wave 3 + มี mock fallback (flag สลับได้เมื่อ rate limit ชน)

---

### D4-6: Testing Scope
**Question**: เธเธฐเธฃเธงเธก test เธเธฃเธฐเน€เธ เธ—เนเธ”เน€เธเนเธ task เธเธฃเธดเธเนเธเนเธเธฃเน€เธเธเธ•เนเธเธตเน (D3 เน€เธฅเธทเธญเธเนเธงเน Vitest + Playwright + fast-check + MSW)

- 1) **Unit + integration + PBT (9 properties) โ€” เน€เธฅเธทเนเธญเธ E2E เน€เธเนเธ optional** โ€” เธเธธเนเธกเธเนเธฒเธ—เธตเนเธชเธธเธ”เธ•เนเธญเน€เธงเธฅเธฒ workshop เน€เธเธฃเธฒเธฐ PBT เธเธฃเธญเธ logic เน€เธชเธตเนเธขเธ (scanner, rate limit, ownership) เนเธฅเธฐ integration เธเธฃเธญเธ invariant เธชเนเธงเธ E2E เธ•เธฑเนเธ Playwright เนเธเนเน€เธงเธฅเธฒเธชเธนเธ **(Recommended)**
- 2) **เธเธฃเธเธ—เธธเธเธเธฑเนเธเธฃเธงเธก E2E** โ€” เธ•เธฃเธเธเธฑเธ testing-strategy.md เธ—เธตเนเธชเธธเธ” เนเธ•เนเน€เธเธดเนเธก task เนเธฅเธฐเน€เธงเธฅเธฒเธญเธขเนเธฒเธเธกเธตเธเธฑเธขเธชเธณเธเธฑเธ
- 3) **Unit + integration เน€เธ—เนเธฒเธเธฑเนเธ** โ€” เธ•เธฑเธ” PBT เธญเธญเธ. เน€เธฃเนเธงเธเธงเนเธฒ เนเธ•เนเธ—เธดเนเธเธเธฒเธฃเธเธดเธชเธนเธเธเน P1 (scanner เนเธกเนเธเธทเธเธเนเธฒ secret) เธเธถเนเธเน€เธเนเธเธเธฅเนเธเธเธงเธฒเธกเธเธฅเธญเธ”เธ เธฑเธขเธซเธฅเธฑเธ
- 4) Other (please specify): _______

**Answer**: 1) Unit + integration + PBT (9 properties) — เลื่อน E2E เป็น optional

---

### D4-7: Task Granularity
**Question**: เธเธเธฒเธ”เธเธญเธ task เนเธ•เนเธฅเธฐเธญเธฑเธเธเธงเธฃเน€เธเนเธเน€เธ—เนเธฒเนเธ”

- 1) **Single-concern** โ€” เธซเธเธถเนเธ task = เธซเธเธถเนเธ component / เธซเธเธถเนเธ endpoint / เธซเธเธถเนเธ test suite. เธ•เธดเธ”เธ•เธฒเธกเธเธงเธฒเธกเธเธทเธเธซเธเนเธฒเนเธ”เนเธฅเธฐเน€เธญเธตเธขเธ”เธเธญ เนเธฅเธฐเนเธ•เนเธฅเธฐ task เธ•เธฃเธงเธเนเธ”เนเธเธเนเธเธ•เธฑเธง **(Recommended)**
- 2) **Atomic** โ€” เธเธญเธขเธขเนเธญเธขเธ—เธตเนเธชเธธเธ” (เนเธขเธ type / เนเธขเธ validation / เนเธขเธ handler). เธเธงเธเธเธธเธกเธฅเธฐเน€เธญเธตเธขเธ”เธกเธฒเธเนเธ•เนเธเธณเธเธงเธ task เธเธงเธกเนเธฅเธฐ overhead เธเธฒเธฃเธเธฑเธ”เธเธฒเธฃเธชเธนเธ
- 3) **Multi-concern** โ€” เธเธฑเธ”เธเธฅเธธเนเธกเธซเธฅเธฒเธข component เนเธ task เน€เธ”เธตเธขเธง (เน€เธเนเธ "เธ—เธณ chat API เธ—เธฑเนเธเธเธธเธ”"). task เธเนเธญเธข เธญเนเธฒเธเน€เธฃเนเธง เนเธ•เนเธขเธฒเธเธ•เนเธญเธเธฒเธฃเธ•เธฃเธงเธเธงเนเธฒเน€เธชเธฃเนเธเธเธฃเธดเธเนเธฅเธฐ rollback เธขเธฒเธ
- 4) Other (please specify): _______

**Answer**: 1) Single-concern — หนึ่ง task = หนึ่ง component / หนึ่ง endpoint / หนึ่ง test suite

---

### D4-8: Parallel Execution
**Question**: เธเธฐเธฃเธฑเธ task เนเธเธเธเธเธฒเธเธซเธฃเธทเธญเน€เธฃเธตเธขเธเธฅเธณเธ”เธฑเธ

- 1) **Sequential เธ เธฒเธขเนเธ wave, เธซเธขเธธเธ”เธฃเธญเธขเธทเธเธขเธฑเธเธเธ wave** โ€” เธ•เธฃเธเธเธฑเธ policy `hands-on-project` เธ•เธฃเธเธ•เธฑเธง เนเธฅเธฐเธฅเธ”เธเธงเธฒเธกเน€เธชเธตเนเธขเธเนเธเธฅเนเธ—เธฑเธเธเธฑเธ **(Recommended)**
- 2) **Parallel เธ เธฒเธขเนเธ wave เธ•เธฒเธก file ownership** โ€” เน€เธฃเนเธงเธเธงเนเธฒเธ–เนเธฒเธกเธตเธซเธฅเธฒเธขเธเธ/เธซเธฅเธฒเธข agent เนเธ•เนเธ•เนเธญเธเธเธดเธขเธฒเธก file ownership เนเธซเนเนเธกเนเธ—เธฑเธ เนเธฅเธฐ policy เธขเธฑเธเธเธฑเธเธเธฑเธเธซเธขเธธเธ”เธเธ wave เธญเธขเธนเนเนเธฅเนเธง
- 3) **Parallel เธเนเธฒเธก wave** โ€” เน€เธฃเนเธงเธชเธธเธ” เนเธ•เนเธเธฑเธ”เธเธฑเธเธฅเธณเธ”เธฑเธ wave เธเธฑเธเธเธฑเธเธเธญเธ policy เนเธ”เธขเธ•เธฃเธ
- 4) Other (please specify): _______

**Answer**: 1) Sequential ภายใน wave, หยุดรอยืนยันจบ wave

---

### D4-9: เธเธฑเธ”เธเธฒเธฃ Risk #1 (Prisma adapter compatibility)
**Question**: เธเธฐเธงเธฒเธ task เธ•เธฃเธงเธ `@next-auth/prisma-adapter@1.0.7` เธเธฑเธ Prisma 7.9.1 เนเธงเนเธ•เธฃเธเนเธซเธ

- 1) **Smoke test เน€เธเนเธ task เนเธฃเธเธชเธธเธ”เธซเธฅเธฑเธ Prisma migrate เนเธ Wave 1** โ€” เธ–เนเธฒเธเธฑเธเธเธฐเธฃเธนเนเธ•เธญเธเธ—เธตเนเธขเธฑเธเนเธเนเธ–เธนเธเนเธฅเธฐเธขเธฑเธเนเธกเนเธกเธตเนเธเนเธ”เธเธถเนเธเธเธฒ เธ•เธฃเธเธเธฑเธ mitigation เธ—เธตเนเธเธฑเธเธ—เธถเธเนเธ design **(Recommended)**
- 2) **เธ•เธฃเธงเธเธ•เธญเธเธ—เธณ auth เธเธฃเธดเธเนเธ Wave 3** โ€” เธฅเธ” task เนเธ Wave 1 เนเธ•เนเธ–เนเธฒเธเธฑเธเธ•เนเธญเธเนเธเนเธ•เธญเธเธกเธตเนเธเนเธ”เธเธถเนเธเธเธฒเนเธฅเนเธง เธ•เนเธเธ—เธธเธเธชเธนเธเธเธงเนเธฒ
- 3) **เธเนเธฒเธกเนเธเน€เธฅเธข เน€เธเธตเธขเธ custom adapter เธ•เธฑเนเธเนเธ•เนเธ•เนเธ (~12 method)** โ€” เน€เธฅเธตเนเธขเธ risk เนเธเนเธเธญเธ เนเธ•เนเน€เธเธดเนเธกเนเธเนเธ”เธ—เธตเนเธ•เนเธญเธเธ”เธนเนเธฅเน€เธญเธเนเธ”เธขเธขเธฑเธเนเธกเนเธฃเธนเนเธงเนเธฒเธเธณเน€เธเนเธเธเธฃเธดเธเนเธซเธก
- 4) Other (please specify): _______

**Answer**: 1) Smoke test เป็น task แรกสุดหลัง Prisma migrate ใน Wave 1

---

### D4-10: Deployment Tasks
**Question**: policy เธฃเธฐเธเธธเธงเนเธฒ deploy เน€เธเนเธเธฅเธณเธ”เธฑเธเธชเธธเธ”เธ—เนเธฒเธขเนเธฅเธฐ optional โ€” เธเธฐเธฃเธงเธก task deploy เนเธงเนเนเธ `tasks.md` เธซเธฃเธทเธญเนเธกเน

- 1) **เธฃเธงเธกเนเธงเนเน€เธเนเธ wave เธชเธธเธ”เธ—เนเธฒเธข เธ—เธณเน€เธเธฃเธทเนเธญเธเธซเธกเธฒเธข optional** โ€” Docker Compose เธ—เธณเธญเธขเธนเนเนเธฅเนเธงเนเธ Wave 1 (dev) เธชเนเธงเธ wave เธเธตเนเธเธทเธญ production-ish compose + healthcheck + smoke test. เธกเธญเธเน€เธซเนเธเธ เธฒเธเธเธฃเธเนเธ•เนเนเธกเนเธเธฑเธเธเธฑเธเธ—เธณ **(Recommended)**
- 2) **เนเธกเนเธฃเธงเธกเน€เธฅเธข** โ€” เธเธเธ—เธตเน dev server เธฃเธฑเธเนเธ”เน เธ•เธฒเธก Definition of Done. task เธเนเธญเธขเธฅเธ เนเธ•เนเธเธฒเธ”เธเธฑเนเธเธ•เธญเธเธ—เธตเน design/operations.md เธฃเธฐเธเธธเนเธงเน
- 3) **เธฃเธงเธกเน€เธเนเธ task เธเธฑเธเธเธฑเธ** โ€” เนเธ”เนเธเธญเธเธ—เธตเน deploy เนเธ”เนเธเธฃเธดเธ เนเธ•เนเน€เธเธดเธเธเธงเนเธฒเธ—เธตเน policy เธเธณเธซเธเธ”เธงเนเธฒ optional
- 4) Other (please specify): _______

**Answer**: 1) รวมไว้เป็น wave สุดท้าย ทำเครื่องหมาย optional

---

## Decisions Summary
<!-- Machine-readable compact summary. Downstream phases: read ONLY this section. -->
<!-- Auto-populated after user fills answers. One line per decision. -->
- D4-1 Breakdown Strategy: Layer-by-layer ภายใน wave (Wave 2 = UI ทั้งหมด + mock, Wave 3 = backend + สลับ data source)
- D4-2 Implementation Approach: Test-after — implement ก่อน, test ตามใน wave ท้าย
- D4-3 Component Priority: Design system + layout shell ก่อน (token .css + design-system.md + Header/Sidebar/Layout)
- D4-4 Mock Data Strategy: ไฟล์ .json + data-access module ที่มี interface เดียวกับ implementation จริง
- D4-5 Integration Strategy: ต่อของจริงตั้งแต่ Wave 3 + mock fallback ผ่าน env flag
- D4-6 Testing Scope: Unit + integration + PBT 9 properties; E2E (Playwright) = optional
- D4-7 Task Granularity: Single-concern (1 task = 1 component / 1 endpoint / 1 test suite)
- D4-8 Parallel Execution: Sequential ภายใน wave, หยุดรอผู้ใช้ยืนยันจบแต่ละ wave
- D4-9 Risk #1 Handling: Smoke test `@next-auth/prisma-adapter` + Prisma 7.9.1 เป็น task แรกหลัง migrate ใน Wave 1
- D4-10 Deployment Tasks: รวมเป็น wave สุดท้าย ทำเครื่องหมาย optional

---

**Instructions**: Fill in your answers above and respond with "done"

---

## Validation Notes (D4)

รัน validation หลังผู้ใช้เลือก "use recommendations" — เจอ 3 conflict ระดับ Medium ผู้ใช้ตอบ **A A A**

### C1 — E2E Framework Without E2E Tasks 🟡 Medium → Resolved (A)

**Detection**: D3 `testing` มี Playwright และ `design/testing-strategy.md` วางโครง E2E ไว้จริง (directory `e2e/` L73, naming `*.spec.ts` L85, helper `session.seedSessionCookie(userId)` L95) แต่ D4-6 เลื่อน E2E เป็น optional

**Resolution**: คง Playwright ไว้ + ใส่ task E2E ใน optional wave ท้าย (1 task setup + scenario task ตาม core flow) ไม่แก้ D3 / testing-strategy.md

### C2 — CI/CD Without Pipeline Tasks 🟡 Medium → Resolved (A)

**Detection**: D3 `secretScanning: "Pre-commit gitleaks + CI"` และ testing-strategy.md L164 มีหัวข้อ `CI integration` แต่ D4 ไม่มี decision เรื่อง pipeline และ policy `hands-on-project` ให้ deploy เป็น optional

**Resolution**: pre-commit gitleaks เป็น task บังคับใน Wave 1 (เหตุผล: มี OpenRouter API key จริงในโปรเจกต์ ต้องกัน commit หลุดตั้งแต่ commit แรก) — GitHub Actions workflow เลื่อนเป็น optional wave ท้าย

### C3 — Task Count vs Capacity 🟡 Medium → Resolved (A)

**Detection**: manifest `decisions.requirements.teamSize: "Medium (4-8)"` ขัดกับความจริงที่รันด้วย solo operator + AI agent และ D4-8 = sequential ทั้งหมด

**Resolution**: แก้ `teamSize` → `"Solo + AI agent (workshop)"` คง scope เดิมไว้ครบ ไม่ตัด US ใด (Definition of Done ของ policy บังคับทำครบ scope; การตัด scope ต้องขออนุมัติแยก)

### Rules ที่ตรวจแล้วไม่ fire

| Rule | ผล |
|---|---|
| TDD Without Team Experience | N/A — D4-2 = test-after |
| No Testing Strategy | ผ่าน — unit + integration + PBT |
| Parallel Dev Without Coordination | N/A — D4-8 = sequential |
| Outside-In Without E2E | N/A — ไม่ได้เลือก outside-in |
| Load Testing Without Load Tasks | N/A — ไม่มี load tool ใน D3 |
| Cloud Deploy Without Infra Tasks | N/A — deploy = Docker Compose local, มี task ใน Wave 1 + optional wave |
| DB Without Migration Tasks | ผ่าน — Prisma Migrate มี task ใน Wave 1 |
| Testing Framework Without Test Tasks | ผ่าน — Vitest / fast-check / MSW มี task รองรับ |

---

## Add-on

การเปลี่ยนแปลงหลังผู้ใช้อนุมัติ D4 — ผู้ใช้ขอให้ "ตรวจสอบลำดับความสำคัญ และเรียบเรียงมาใหม่" แล้วยืนยัน ("ok") ให้ดำเนินการตามโครงที่เสนอ

### T1 — D4-1 แก้เป็นกลยุทธ์ผสม (supersedes D4-1 เดิม)

**เดิม (D4-1)**: Layer-by-layer ภายใน wave — Wave 2 = **UI ทั้งหมด** + mock, Wave 3 = backend + สลับ data source

**ใหม่**: กลยุทธ์แยกตามความสำคัญของฟีเจอร์
- **Core chat** = layer-by-layer คงเดิม — Wave 2 ทำ chat UI บน mock, Wave 3–4 ต่อ backend จริง (policy ข้อ 2 → ข้อ 3)
- **Admin** = feature-paired (UI + API คู่กันต่อฟีเจอร์) ใน Wave 5

**เหตุผล**: admin จัดอยู่ใน policy `hands-on-project` § Task Execution Order **ข้อ 4 "step อื่น ๆ"** ไม่ใช่ข้อ 2/3 ที่ระบุว่า "Core features" จึงไม่จำเป็นต้องผ่านขั้น mock-first

ปัญหาที่แก้: ในโครง v1 admin UI 6 หน้าถูกสร้างใน Wave 2 แล้วรอ 31 task โดยไม่ถูก validate เลย การจับคู่ UI กับ API ทำให้แต่ละกลุ่ม admin ตรวจได้จบในตัวทันที

**ความเสี่ยงที่รับไว้**: ถ้าตีความ policy ต่างออกไป (ว่า admin เป็น core feature) ต้องกลับไปใช้โครง v1 — บันทึกไว้ใน `tasks.md` § Notes → Technical debt #7

### T2 — เพิ่ม Wave 4 แยกจาก Wave 3

**เดิม**: Wave 3 = Phase 6–10 รวม 31 task เป็น confirmation gate เดียว

**ใหม่**: Wave 3 = Phase 5–8 (20 task, gate = chat loop ทำงาน) · Wave 4 = Phase 9–10 (6 task, gate = core product ครบ + verified)

**เหตุผล**: policy บังคับให้หยุดรอผู้ใช้ยืนยันเมื่อจบแต่ละ wave — gate ที่ยาว 31 task ทำให้กลไกนี้แทบไม่มีประโยชน์ ถ้าทิศทางผิดจะรู้ตอนสายไปแล้ว

ไม่กระทบ D4-8 (ยังเป็น sequential ทั้งหมด) — เปลี่ยนแค่จำนวน gate จาก 6 → 7

### T3 — แก้ dependency bug: 2.4 ↔ 2.5

**ปัญหา**: v1 วาง task 2.4 = smoke test adapter (ต้อง "login ด้วย GitHub จริง") ไว้ **ก่อน** task 2.5 = register GitHub OAuth App + กรอก `GITHUB_ID`/`GITHUB_SECRET` และ `Deps` ของ 2.4 อ้างแค่ 2.2 → ทำตามลำดับที่เขียนไว้จะรัน smoke test ไม่ได้เลย

**แก้**: สลับลำดับ — 2.4 = GitHub OAuth App + env wiring · 2.5 = smoke test (`Deps: 2.2, 2.4`)

นี่เป็นการแก้ข้อผิดพลาด ไม่ใช่การเปลี่ยน decision

### T4 — แยก task ที่เป็น multi-concern (สอดคล้อง D4-7 มากขึ้น)

| v1 | v2 | เหตุผล |
|---|---|---|
| 10.6 "wire admin UI" (4 หน้าใน 1 task) | 11.5, 12.3, 12.6, 13.3 | 1 task = 1 concern ตาม D4-7 |
| 11.4 "ลบ mock ทั้งหมด + verify" | 10.2 (chat/conversation) + 14.3 (admin + verify 15 US) | v1 ลบ mock ทั้งหมดใน Wave 4 แต่ admin ยังใช้ mock อยู่ — ลำดับขัดกันเอง |
| — | เพิ่ม 11.6 | model selector (4.6) ไม่มี task ต่อเข้า `GET /api/models` จริงในโครง v1 → ค้างที่ mock ตลอด |

### T5 — แยก Chat Guardrails เป็น phase ของตัวเอง

**เดิม**: scanner / rate limiter / audit logger อยู่ในกลุ่ม "Server Foundation" (v1 Phase 6) รวมกับ config/logger/errors/db/guards

**ใหม่**: แยกเป็น Phase 7 "Chat Guardrails" วางไว้ระหว่าง auth และ chat pipeline

**เหตุผล**: ทั้ง 3 ตัวเป็น prerequisite **ตรง** ของ orchestrator (8.6) ไม่ใช่ foundation ทั่วไป การจัดกลุ่มแบบ v1 ซ่อนความจริงนี้ไว้ และการเลื่อนออกไปทีหลัง (ซึ่งดูเหมือนจะเร่ง milestone ได้) จะทำให้ต้องเขียน orchestrator ซ้ำ รวมทั้งเป็นการปล่อย chat loop ที่ขัด US-012 / US-013 ซึ่งอยู่ใน scope

### ผลรวมของ Add-on

| | v1 | v2 |
|---|---|---|
| Tasks | 91 | 96 |
| Phases | 16 | 19 |
| Waves | 6 | 7 |
| Milestone แรกที่ระบบทำงานจริง | #51 (56%) | #44 (46%) |
| Gate ที่ยาวที่สุด | 31 task | 20 task |
| Dependency bug | 1 (2.4/2.5) | 0 |

Decision อื่นทั้งหมด (D4-2 ถึง D4-10) **ไม่เปลี่ยน**


### T6 — FE-first execution order + autonomous mode + pre-approve design system

**Trigger**: ผู้ใช้ขอ "ทำ front end ก่อนเพื่อเห็นหน้าเว็บ" + "ใช้ autonomous mode / ใช้ค่าแนะนำทั้งหมดสำหรับ design system / ถ้า smoke test ผ่านให้เดินต่อ / เดินต่อจนจบ wave แล้วค่อยรายงาน / ถ้าติดปัญหาให้ถามก่อน"

**การเปลี่ยนแปลง**:

1. **Mode**: standard → **autonomous** — ทำต่อเนื่องจนจบ wave ไม่หยุดรอทุก task
2. **Execution order (Wave 1)**: ปรับให้เห็นหน้าจอเร็วที่สุด
   - 1.2 (scaffold) → 3.1 (design system) → 3.2 (token .css) → 3.3 (primitives) → 3.4 (shell) → 4.1–4.8 (chat UI mock) → **หยุดรายงาน**
   - จากนั้น: 1.3, 1.4, 1.5, 1.6, 1.7, Phase 2 ทั้งหมด
3. **Design system pre-approve**: ผมเลือก palette / ฟอนต์ / blueprint เองตาม requirements + UX best practice โดยไม่หยุดถาม (บันทึกใน `design-system.md` ให้ traceable)
4. **Smoke test (2.5)**: ถ้าผ่านให้เดินต่อเลย · ถ้าไม่ผ่านให้ **หยุดถาม** (เลือก fallback)
5. **ปัญหาอื่น**: ถ้าติดให้ถามก่อนดำเนินการต่อ

**ผลต่อ wave structure**: ไม่เปลี่ยน 7 waves — เปลี่ยนแค่ลำดับ **ภายใน** Wave 1 (ทำ Phase 3 + 4 ก่อน Phase 1.3–1.7 และ Phase 2) · Wave 2 (เดิม) ถูกรวมเข้า Wave 1 ที่ปรับแล้ว · หลังจากเห็นหน้าจอ จะกลับมาทำ infra + DB ของ Wave 1 เดิมก่อนเข้า Wave 3

**เหตุผล**: workshop — ต้องเห็นผลงานหน้าจอเร็วที่สุดเพื่อ validate UX ก่อนลงทุนกับ infra/backend
