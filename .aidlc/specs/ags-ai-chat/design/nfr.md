# Non-Functional Requirements

## Overview

NFR ชุดนี้เป็น **workshop scale** ตาม Add-on A3 — ปรับลงจาก requirement เดิม (50-100 concurrent, P95 ≤ 5s, SLA 99.5%) เพราะข้อจำกัดของ OpenRouter free tier

---

## Performance

### Targets

| Metric | MVP target | เดิม (deferred) | วัดอย่างไร |
|---|---|---|---|
| Concurrent users | 5–10 | 50–100 | จำนวน session ที่ active พร้อมกัน |
| Chat response P95 | ≤ 15s | ≤ 5s | เวลาจากรับ request ถึง SSE `done` |
| Time to first chunk | ≤ 5s | — | เวลาจากรับ request ถึง SSE `chunk` แรก |
| Conversation list | ≤ 500ms | — | `GET /api/conversations` |
| Conversation detail | ≤ 2s | — | `GET /api/conversations/{id}` (US-004) |
| Session lookup overhead | ≤ 20ms | — | query #1 + #2 ใน data-model |

**ทำไม P95 ถึงขยายเป็น 15s**: free tier model อยู่ใน shared queue เวลาตอบขึ้นกับภาระของ provider ที่เราควบคุมไม่ได้ การตั้งเป้า 5s แล้วทำไม่ได้จะทำให้ตัวเลขไม่มีความหมาย จึงตั้งตามความจริงและระบุ 5s ไว้เป็น production target เมื่อย้ายไป paid tier

**Time to first chunk สำคัญกว่า total latency ในแง่ UX** — ผู้ใช้เห็นข้อความเริ่มไหลใน 5s ถือว่ารับได้ แม้ทั้งคำตอบจะใช้ 15s

### Optimization ที่ทำในดีไซน์นี้

| เทคนิค | ที่ไหน | ผล |
|---|---|---|
| SSE streaming | C3, C6 | ผู้ใช้เห็นผลทันทีไม่ต้องรอทั้งคำตอบ |
| Composite index `(userId, updatedAt DESC)` | `Conversation` | sidebar query ไม่ต้อง sort ใน memory |
| Composite index `(conversationId, createdAt)` | `Message` | โหลด thread ตามลำดับโดยไม่ sort |
| Composite index `(isEnabled, fallbackOrder)` | `ModelConfig` | resolve model ไม่ scan ทั้งตาราง |
| แยก query sidebar กับ messages | C4 | sidebar ไม่โหลด message ที่ไม่ได้ใช้ |
| TanStack Query cache | C12 | ไม่ยิงซ้ำเมื่อสลับ conversation ไปมา |
| Streaming buffer ใน Zustand | C12 | chunk ไม่เขียน query cache → ไม่ re-render ทั้ง tree |
| Prisma client singleton | `db.ts` | ไม่สร้าง connection pool ใหม่ทุก request |

### สิ่งที่ตั้งใจไม่ทำ

| ไม่ทำ | เหตุผล |
|---|---|
| Response caching ของ LLM | คำตอบขึ้นกับ context ที่ต่างกันทุกครั้ง hit rate จะต่ำมาก |
| CDN | single-instance local deployment ไม่มี geographic distribution |
| Read replica | traffic ระดับ 5-10 users ไม่จำเป็น |
| Redis cache | ตัดออกตาม D3-11 — เพิ่ม container โดยไม่ได้ประโยชน์ที่ scale นี้ |

---

## Scalability

### แนวทางปัจจุบัน

| หัวข้อ | MVP |
|---|---|
| Scaling model | Fixed capacity — single container (D3-16) |
| DB connection pool | Prisma default (ปรับด้วย `connection_limit` ใน `DATABASE_URL` ถ้าจำเป็น) |
| Rate limiting | in-memory token bucket + global concurrency cap (D3-11) |

### ข้อจำกัดที่ทราบและทางแก้เมื่อต้อง scale

| ข้อจำกัด | ผลเมื่อ scale | ต้องเปลี่ยนเป็น |
|---|---|---|
| Rate limiter เป็น in-memory | หลาย instance จะนับแยกกัน → เกินโควตารวม | ย้าย token bucket ไป Redis |
| Rate limiter หายเมื่อ restart | counter รีเซ็ต ผู้ใช้ยิงได้เกินชั่วคราว | เช่นเดียวกัน — Redis |
| Free tier throughput | คอขวดอยู่ที่ provider ไม่ใช่ที่แอป | paid tier หรือ self-hosted model |
| Single instance | ไม่มี redundancy | หลาย replica + load balancer + sticky session ไม่จำเป็น (session อยู่ใน DB แล้ว) |

> **ข้อสังเกต**: D3-9 เลือก database session ทำให้การ scale ออกหลาย instance ไม่ต้องทำ sticky session — เป็นผลพลอยได้ที่ดีจากการเลือก OAuth + DB session

---

## Security

### ระดับ

**Standard + compliance-driven** — มีข้อกำหนด PDPA และนโยบายองค์กรที่ต้องปฏิบัติตาม

### Controls ที่ implement ใน MVP

| Control | วิธี | Story |
|---|---|---|
| Authentication | GitHub OAuth 2.0 (ไม่เก็บ password) | US-001 |
| Authorization | RBAC 3 roles, default-deny, 2 ชั้น (middleware + service guard) | US-002 |
| Data isolation | scope ทุก query ด้วย `userId` ของ session ฝั่ง server | US-011 |
| Session management | database-backed, revoke ได้ทันที, HttpOnly + Secure + SameSite | US-002, US-014 |
| Secret management | env vars ฝั่ง server เท่านั้น, `import 'server-only'` guard, fail-fast validation | US-014 |
| Encryption in transit | TLS 1.2+ (staging/production) | US-014 |
| Encryption at rest | PostgreSQL encryption (staging/production) | US-014 |
| Input validation | Zod ทุก endpoint | ทุก story |
| Sensitive data prevention | regex scanner ฝั่ง server ก่อนส่งออกนอก | US-012 |
| Audit logging | ทุก AI interaction + auth event + admin action, retention ≥ 90 วัน | US-013 |
| Secret scanning | gitleaks pre-commit + CI | D3-13 |
| XSS prevention | escape markdown จาก model output | US-005 |
| CSRF | NextAuth built-in state/token | US-001 |

### OWASP Top 10 mapping

| หมวด | การจัดการในดีไซน์นี้ |
|---|---|
| A01 Broken Access Control | RBAC 2 ชั้น + ownership check + default-deny + I1–I5 integration test |
| A02 Cryptographic Failures | TLS in transit, encryption at rest, ไม่เก็บ password, token อยู่ใน DB ไม่ถึง client |
| A03 Injection | Prisma parameterized query, Zod validation, escape markdown output |
| A04 Insecure Design | threat consideration ในดีไซน์: prompt injection ผ่าน role (P9), data leak ผ่าน scanner return value (P1), model allowlist bypass (P5) |
| A05 Security Misconfiguration | fail-fast env validation, `.env.example` ไม่มีค่าจริง, default-deny routing |
| A06 Vulnerable Components | exact version pinning, dependency ต้อง audit ก่อนเพิ่ม |
| A07 Auth Failures | delegate ไป GitHub, ไม่มี password ให้ brute-force, session revoke ได้ |
| A08 Data Integrity Failures | Prisma migration versioned, transaction สำหรับ business rule ที่มี race (I6, I7) |
| A09 Logging Failures | structured log + correlation id + audit table แยก + redact config |
| A10 SSRF | ไม่รับ URL จากผู้ใช้ไปเรียก — outbound มีแค่ OpenRouter และ GitHub ที่ hardcode |

### ความเสี่ยงที่ยอมรับ (workshop context)

| ความเสี่ยง | เหตุผลที่ยอมรับ | เงื่อนไขก่อน production |
|---|---|---|
| ไม่มี encryption at rest ใน local dev | ใช้ seed data ไม่ใช่ข้อมูลจริง + PDPA policy ห้ามใส่ข้อมูลจริง | เปิดก่อน deploy staging |
| API key อยู่ใน `.env` บนเครื่อง dev | workshop key ชั่วคราว | ย้ายไป secret manager |
| ไม่มี WAF / rate limit ระดับ edge | local ไม่ expose สู่ internet | เพิ่มก่อน expose |
| Audit purge ต้อง trigger เอง | single container ที่ restart บ่อยตอน dev ทำให้ scheduler ไม่แน่นอน | cron ภายนอกหรือ managed scheduler |
| ไม่มี MFA | GitHub เป็นผู้จัดการ MFA ให้ | บังคับ MFA ที่ระดับ GitHub organization |

---

## Availability & Reliability

| หัวข้อ | MVP | เดิม (deferred) |
|---|---|---|
| Availability target | best effort | ≥ 99.5% SLA |
| Redundancy | ไม่มี — single instance | multi-instance + LB |
| Health check | `GET /api/health` (DB connectivity) | + readiness แยก |
| Auto-restart | Docker `restart: unless-stopped` + healthcheck | orchestrator-managed |
| Graceful shutdown | 30s timeout + ปิด SSE stream อย่างชัดเจน | + drain delay |
| Circuit breaker | ไม่มี — fallback chain ทำหน้าที่คล้ายกัน | พิจารณาเมื่อมีหลาย provider |

### Backup & recovery

| หัวข้อ | MVP | หมายเหตุ |
|---|---|---|
| Database backup | ไม่มี automated backup | volume `pgdata` คงอยู่ระหว่าง restart แต่หายเมื่อ `docker compose down -v` |
| RPO / RTO | ไม่กำหนด | workshop data ไม่มีมูลค่า สร้างใหม่ได้ด้วย seed |
| Recovery procedure | `docker compose down -v && docker compose up --build` → migrate + seed ใหม่ | |

**ก่อน production ต้องมี**: `pg_dump` ตามกำหนดเวลา + ทดสอบ restore + กำหนด RPO/RTO ตาม business requirement

### Degradation behavior

| Dependency ล่ม | พฤติกรรมของระบบ |
|---|---|
| OpenRouter ล่มทั้งหมด | หน้า chat ยังเปิดได้ อ่านประวัติได้ admin ใช้ได้ — ส่งข้อความใหม่ได้ 502 พร้อมข้อความชัดเจน |
| OpenRouter บาง model ล่ม | fallback chain สลับไป model ที่เหลือโดยผู้ใช้ไม่รู้สึก (US-008) |
| GitHub OAuth ล่ม | ผู้ใช้ที่มี session อยู่แล้วยังใช้งานต่อได้ (session อยู่ใน DB ของเรา) — login ใหม่ไม่ได้ |
| PostgreSQL ล่ม | ระบบใช้งานไม่ได้ทั้งหมด, `/api/health` ตอบ 503, Docker restart container |

> จุดที่ควรสังเกต: การเลือก database session ทำให้ **GitHub ล่มไม่กระทบผู้ใช้ที่ login อยู่แล้ว** ต่างจาก JWT ที่ต้อง refresh ผ่าน provider

---

## Data Privacy (PDPA)

| ข้อกำหนด | การจัดการ |
|---|---|
| Data minimization | เก็บเฉพาะ profile ที่ GitHub ให้ (id, name, email, avatar) ไม่ขอ scope เพิ่ม |
| ไม่ใช้ข้อมูลจริงในการพัฒนา | seed data เป็นข้อมูลสมมติ, factory ใน test สร้างข้อมูลปลอม |
| ไม่ log ข้อมูลอ่อนไหว | redact config + audit schema ที่ไม่มี field สำหรับ content |
| Data masking | email แสดงแบบ `som***@ags.local` ใน log |
| ระยะเวลาจัดเก็บ | audit ≥ 90 วันแล้ว purge, session ลบเมื่อหมดอายุ, conversation ผู้ใช้ลบเองได้ |
| การส่งต่อบุคคลภายนอก | prompt ถูกส่งไป OpenRouter → provider ที่ควบคุมไม่ได้ → บังคับ scanner (US-012) + notice + acknowledgement (US-015) |
| สิทธิ์ของเจ้าของข้อมูล | ลบ conversation ได้เอง; **ยังไม่มี** export/ลบบัญชีตัวเอง — ต้องเพิ่มก่อน production |

### Known limitations ที่บันทึกไว้

| # | ข้อจำกัด | ผลกระทบ |
|---|---|---|
| 1 | **Data residency ไม่รับประกัน** — OpenRouter route ไป provider ทั่วโลก | ทำ requirement `ap-southeast-1` ไม่ได้ |
| 2 | **No-training guarantee ไม่ครบ** — บาง free provider อาจเก็บ prompt | ต้องตรวจ policy ต่อ provider + ห้ามส่งข้อมูลลูกค้า |
| 3 | **Auth identity อยู่ที่ GitHub** | identity data ไม่อยู่ในองค์กร → production migration path คือ GitLab self-hosted OIDC |
| 4 | ไม่มี data export / account deletion สำหรับเจ้าของข้อมูล | ต้องเพิ่มก่อน production เพื่อรองรับสิทธิ์ตาม PDPA |

---

## Traceability

| NFR concern | Design artifact |
|---|---|
| Performance targets | requirements.md § Non-Functional Notes |
| Index strategy | data-model.md § Access Patterns |
| Streaming design | components.md § C3, api-spec.md § POST /api/chat |
| Rate limiting | components.md § C7, decisions-design.md § D3-11 |
| Security controls | components.md (C1, C2, C6, C8, C14), correctness.md (P1–P9, I1–I14) |
| Degradation behavior | integration.md § Error handling |
| Audit retention | data-model.md § AuditLog, operations.md § Audit Log Operations |
| Known limitations | requirements.md § Known Limitations, decisions-requirements.md § Add-on, decisions-design.md § Add-on |
