# Operations Design

## Summary
- **Observability Level**: Minimal (D3-17)
- **Error Tracking**: Log-based with correlation ID (D3-18)
- **Lifecycle Management**: Basic health endpoint (D3-19)
- **Logging Format**: structured JSON (production) / pretty (dev)
- **Logging Library**: pino 10.3.1

> ระดับ Minimal ตาม D3-17 → เอกสารนี้มีเฉพาะ Logging, Health, Graceful Shutdown, Error Handling, Configuration ไม่มี Metrics และ Alerting

---

## Logging

### Strategy

| หัวข้อ | ค่า |
|---|---|
| Format | JSON เมื่อ `NODE_ENV=production`, pino-pretty เมื่อ dev |
| Library | pino 10.3.1 |
| Levels | `error`, `warn`, `info`, `debug` |
| Default level | `info` (ปรับด้วย `LOG_LEVEL`) |
| Correlation | `requestId` (ULID) สร้างที่ middleware ถ้าไม่มี header `X-Request-Id` เข้ามา; forward ค่าเดิมถ้ามี |
| Response header | ทุก response ส่ง `X-Request-Id` กลับ — ผู้ใช้แจ้ง id นี้เวลารายงานปัญหา |
| Sampling | ไม่ sample `error`/`warn`; `debug` ปิดโดย default |

### Per-component logging

| Component | Key log events | Level | Context fields |
|---|---|---|---|
| C1 AuthGateway | sign-in สำเร็จ / ล้มเหลว, สร้าง user ใหม่, ปฏิเสธเพราะ `isActive=false` | info / warn | `requestId`, `userId`, `provider`, `reason` |
| C2 AuthorizationGuard | ปฏิเสธเพราะ role ไม่พอ, ปฏิเสธเพราะไม่ใช่เจ้าของ | warn | `requestId`, `userId`, `role`, `path`, `resourceId` |
| C3 ChatOrchestrator | เริ่ม/จบ request, stream ขาด, บล็อกเพราะ sensitive data | info / warn | `requestId`, `userId`, `conversationId`, `model`, `durationMs` |
| C4 ConversationService | ลบ conversation | info | `requestId`, `userId`, `conversationId` |
| C5 ModelRouter | auto-route ไป model ไหน, เข้า fallback | info / warn | `requestId`, `requestedModel`, `resolvedModel`, `wasAutoRouted`, `fallbackDepth` |
| C6 OpenRouterClient | เรียก provider, 429, auth error, timeout | info / warn / error | `requestId`, `model`, `statusCode`, `durationMs`, `promptTokens`, `completionTokens` |
| C7 RateLimiter | ปฏิเสธเพราะเกินโควตา, concurrency เต็ม | warn | `requestId`, `userId`, `retryAfterMs`, `reason` |
| C8 SensitiveDataScanner | ตรวจพบ pattern | warn | `requestId`, `userId`, `categories` (ประเภทเท่านั้น) |
| C9 SystemPromptService | แก้ไข prompt | info | `requestId`, `userId`, `promptId`, `action` |
| C10 ModelConfigService | toggle model, เปลี่ยน default, ปฏิเสธ model ที่ไม่ฟรี | info / warn | `requestId`, `userId`, `modelId`, `action` |
| C11 AuditLogger | เขียน audit ล้มเหลว | error | `requestId`, `eventType`, `error.name` |
| C12 ChatUI / C13 AdminUI | — | — | client-side ไม่ส่ง log ไป server ใน MVP |
| C14 ConfigValidator | env ขาด (ตอน boot) | fatal | `missingVars` (ชื่อเท่านั้น) |
| C15 HealthEndpoint | readiness ล้มเหลว | warn | `failures`, `latencyMs` |

### Sensitive data rules

**ห้าม log เด็ดขาด**
- `OPENROUTER_API_KEY`, `GITHUB_SECRET`, `NEXTAUTH_SECRET`, `DATABASE_URL` (ทั้งค่าและบางส่วน)
- OAuth access/refresh token
- เนื้อหา prompt และ response
- ค่าที่ C8 ตรวจพบ (log ได้เฉพาะ **ประเภท** เช่น `["API_KEY"]`) — US-012
- `sessionToken`

**Mask เมื่อจำเป็นต้องแสดง**

| ข้อมูล | รูปแบบ | ตัวอย่าง |
|---|---|---|
| email | 3 ตัวแรก + domain | `som***@ags.local` |
| GitHub avatar URL | ตัด query string | `https://avatars.githubusercontent.com/u/12345` |
| ขนาด prompt | log จำนวน token ไม่ log เนื้อหา | `promptTokens: 1240` |

**ต้องมีทุก log entry**: `requestId`, `timestamp`, `level`, `msg`  
**ต้องมีเมื่อมี session**: `userId`  
**ต้องมีสำหรับ operation ที่วัดเวลาได้**: `durationMs`

### pino redact config

ตั้ง `redact` paths ที่ระดับ logger instance เพื่อกันการเผลอ log object ที่มี secret:

```
redact: {
  paths: [
    'req.headers.authorization',
    'req.headers.cookie',
    '*.access_token', '*.refresh_token', '*.id_token',
    '*.sessionToken',
    '*.password', '*.secret', '*.apiKey',
    'env.*'
  ],
  censor: '[REDACTED]'
}
```

---

## Health & Readiness

### Endpoints

| Endpoint | Purpose | Auth | Response |
|---|---|---|---|
| `GET /api/health` | liveness + readiness รวมกัน | public (internal only ตอน deploy จริง) | `200` เมื่อพร้อม / `503` เมื่อไม่พร้อม |

> D3-19 เลือก Basic → มี endpoint เดียว ไม่แยก `/health` กับ `/health/ready` เพราะ single container ไม่มี orchestrator ที่ต้องการสัญญาณแยก

### Readiness checks

| Dependency | วิธีตรวจ | Timeout | เมื่อล้มเหลว |
|---|---|---:|---|
| PostgreSQL | `SELECT 1` ผ่าน Prisma | 2s | `503` + `failures: ["database"]` |

**OpenRouter ไม่ถูกตรวจโดยเจตนา** — เป็น external dependency ที่ล่มได้โดยที่แอปยังให้บริการหน้าอื่น (history, admin) ได้ ถ้าใส่ใน healthcheck จะทำให้ Docker restart container โดยไม่จำเป็น (ดู components.md § C15)

### Response schema

```json
{
  "status": "ready",
  "uptime": 84213,
  "checks": { "database": { "status": "ok", "latencyMs": 2 } },
  "version": "0.1.0"
}
```

```json
{
  "status": "not_ready",
  "uptime": 12,
  "failures": ["database"],
  "checks": { "database": { "status": "error", "error": "connection refused" } }
}
```

> `checks.database.error` แสดงข้อความสั้นของ connection error เท่านั้น **ห้ามมี connection string** อยู่ในนั้น

### Docker healthcheck

ตั้งใน `docker-compose.yml` (ดู implementation.md): `interval: 15s`, `timeout: 5s`, `retries: 5`, `start_period: 40s` — `start_period` เผื่อเวลา migrate + seed ตอน boot ครั้งแรก

---

## Graceful Shutdown

### Sequence

```
SIGTERM (docker compose down / restart)
  1. หยุดรับ connection ใหม่
  2. /api/health ตอบ 503 ทันที
  3. รอ in-flight request จบ (default 30s)
     - SSE stream ที่ยังไหลอยู่: ส่ง event error {"code":"SERVER_SHUTTING_DOWN"} แล้วปิด stream
  4. ปิด Prisma connection pool ($disconnect)
  5. flush pino
  6. exit 0

เกิน timeout:
  → log warn พร้อมจำนวน request ที่ถูกทิ้ง
  → ปิด connection ที่เหลือ
  → exit 1
```

**จุดที่ต้องระวังเป็นพิเศษ**: SSE stream ของ C3 เป็น long-lived connection ถ้าไม่จัดการจะทำให้ shutdown ค้างครบ 30s ทุกครั้งที่มีคนใช้งาน จึงต้องปิด stream อย่างชัดเจนในขั้นที่ 3 ไม่ใช่รอให้จบเอง

### Configuration

| Setting | Default | Env |
|---|---:|---|
| Shutdown timeout | 30000 ms | `SHUTDOWN_TIMEOUT_MS` |

> ไม่มี drain delay เพราะไม่มี load balancer หน้า container (single instance)

---

## Error Handling & Reporting

### Error classification

| Category | HTTP | Log level | Retry? | ตัวอย่างในระบบนี้ |
|---|---|---|:---:|---|
| Client error | 4xx | warn | ✗ | validate ไม่ผ่าน, ไม่มีสิทธิ์, model ไม่อยู่ใน allowlist, ไฟล์ใหญ่เกิน |
| Rate limited | 429 | warn | ✓ (ฝั่ง client) | เกินโควตาต่อผู้ใช้, concurrency เต็ม |
| Provider error | 502 / 504 | error | ✓ (fallback chain) | OpenRouter 5xx, timeout |
| Programming error | 500 | error | ✗ | unhandled exception, null reference |
| Fatal | — | fatal | ✗ | env ขาดตอน boot, ต่อ DB ไม่ได้ตอน start |

### Error log structure

```json
{
  "level": "error",
  "time": "2026-08-25T08:32:04.123Z",
  "requestId": "01JBQ8Z3K7X9M2N4P6R8T0V2W4",
  "err": {
    "name": "ProviderUnavailableError",
    "message": "OpenRouter returned 503",
    "code": "PROVIDER_ERROR",
    "stack": "[เฉพาะเมื่อ NODE_ENV !== production]"
  },
  "context": {
    "operation": "OpenRouterClient.streamChat",
    "userId": "clxu001",
    "model": "z-ai/glm-5.2:free",
    "fallbackDepth": 1,
    "durationMs": 8420
  },
  "msg": "provider call failed"
}
```

**กติกา**: `err.stack` ถูกตัดออกเมื่อ production · ไม่มี field ใดใน `context` ที่มีเนื้อหา prompt หรือค่า secret

### Error tracking (D3-18 = log-based)

ไม่ใช้ external service ตาม D3-18 การสืบหาปัญหาทำผ่าน:

```bash
docker compose logs app | grep '"requestId":"01JBQ8Z3K7X9M2N4P6R8T0V2W4"'
docker compose logs app | grep '"level":50'    # pino: 50 = error
```

`requestId` เชื่อม 3 ที่เข้าด้วยกัน: response header ที่ผู้ใช้เห็น → log entry → `AuditLog.metadata.requestId`

**Upgrade path**: เมื่อขึ้น production ให้เพิ่ม Sentry (free tier) หรือส่ง pino ไป Loki — ทั้งสองทางไม่ต้องแก้โครงสร้าง log เพราะเป็น JSON ที่มี correlation id อยู่แล้ว

### Error boundary mapping

| ชั้น | ทำอะไร |
|---|---|
| Route handler | `try/catch` → `toHttpError(err)` แปลง typed error เป็น response ตาม api-spec § Error codes |
| SSE (C3) | error หลังเปิด stream แล้ว → ส่ง SSE `error` event แทน HTTP status |
| React (C12/C13) | `error.tsx` ต่อ route segment + toast สำหรับ error ชั่วคราว |
| Process | `process.on('unhandledRejection')` และ `'uncaughtException'` → log `fatal` แล้ว exit(1) ให้ Docker restart |

---

## Configuration Management

### Required environment variables

| Variable | Required | Default | Sensitive | คำอธิบาย |
|---|:---:|---|:---:|---|
| `DATABASE_URL` | ✅ | — | ✅ | PostgreSQL connection |
| `NEXTAUTH_URL` | ✅ | — | — | base URL สำหรับ OAuth callback |
| `NEXTAUTH_SECRET` | ✅ | — | ✅ | เข้ารหัส session token |
| `GITHUB_ID` | ✅ | — | — | OAuth App Client ID |
| `GITHUB_SECRET` | ✅ | — | ✅ | OAuth App Client Secret |
| `OPENROUTER_API_KEY` | ✅ | — | ✅ | LLM provider key — backend only |
| `BOOTSTRAP_ADMIN_EMAIL` | ✅ | — | — | email ที่ได้ role ADMIN ตอน seed |
| `NODE_ENV` | — | `development` | — | |
| `PORT` | — | `3000` | — | |
| `LOG_LEVEL` | — | `info` | — | |
| `APP_URL` | — | `http://localhost:3000` | — | `HTTP-Referer` ให้ OpenRouter |
| `RATE_LIMIT_PER_USER` | — | `20` | — | |
| `RATE_LIMIT_WINDOW_MS` | — | `300000` | — | |
| `MAX_CONCURRENT_LLM_CALLS` | — | `5` | — | |
| `MAX_ATTACHMENT_BYTES` | — | `1048576` | — | |
| `AUDIT_RETENTION_DAYS` | — | `90` | — | |
| `SHUTDOWN_TIMEOUT_MS` | — | `30000` | — | |
| `WATCHPACK_POLLING` | — | — | — | ตั้ง `true` บน Windows |

### Startup validation (C14)

```
1. Zod parse process.env
2. ถ้าขาด required → log fatal พร้อม "missing required env: GITHUB_SECRET, OPENROUTER_API_KEY"
   ⚠️ พิมพ์เฉพาะ "ชื่อ" ห้ามพิมพ์ค่า (US-014)
3. ตรวจรูปแบบ: DATABASE_URL เป็น URI ที่ parse ได้, PORT เป็นตัวเลข, NEXTAUTH_URL เป็น URL
4. ทดสอบต่อ PostgreSQL
   - ต่อไม่ได้ → log fatal + exit(1) (critical dependency)
5. ไม่ทดสอบ OpenRouter ตอน boot
   - เป็น non-critical: แอปยังใช้งานหน้า history/admin ได้แม้ provider ล่ม
   - ถ้าจะทดสอบ ต้องเสีย quota ไปกับ health check ทุกครั้งที่ restart
6. freeze config object แล้ว export
```

---

## Audit Log Operations (US-013)

Audit เป็นข้อกำหนดด้าน compliance แยกจาก application log — ดู `data-model.md § AuditLog` สำหรับ schema

| หัวข้อ | ค่า |
|---|---|
| เก็บที่ | ตาราง `AuditLog` ใน PostgreSQL (D3-20) |
| Retention | ≥ 90 วัน (`AUDIT_RETENTION_DAYS`) |
| Purge | `POST /api/audit/purge` (ADMIN) — ลบ audit เก่า + session ที่หมดอายุ |
| เรียก purge อย่างไร | MVP: admin กดเอง / cron ภายนอกยิง endpoint. ไม่มี in-process scheduler เพราะ single container ที่ restart บ่อยตอน dev จะทำให้ตารางเวลาไม่แน่นอน |
| อ่านได้โดย | ADMIN เท่านั้น |
| **ห้ามเก็บ** | เนื้อหา prompt/response, ค่าที่ scanner ตรวจพบ, token, secret |

**ความต่างจาก application log**

| | Application log (pino) | Audit log (DB) |
|---|---|---|
| ปลายทาง | stdout → `docker logs` | ตาราง PostgreSQL |
| อายุ | ตาม Docker log rotation | ≥ 90 วัน |
| จุดประสงค์ | debug / operate | compliance / ตรวจสอบย้อนหลัง |
| Query | grep | SQL + `/api/audit` |

---

## Traceability

| Operations concern | Related design artifact |
|---|---|
| Per-component logging | components.md (C1–C16) |
| Readiness check target | integration.md § Integration Testing, data-model.md |
| Error classification | api-spec.md § Error codes |
| Configuration variables | implementation.md § Environment variables |
| Health endpoint path | api-spec.md § Health (ไม่ชนกับ API route อื่น) |
| Audit schema & retention | data-model.md § AuditLog |
| Graceful shutdown vs SSE | components.md § C3, api-spec.md § POST /api/chat |
