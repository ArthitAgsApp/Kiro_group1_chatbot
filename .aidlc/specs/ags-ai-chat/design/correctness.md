# Correctness Properties

## Overview

**PBT Framework**: fast-check 4.9.0 (D3-15)

D3-15 กำหนดให้ใช้ integration test สำหรับ critical invariants และ property-based test สำหรับ sensitive data detection patterns เอกสารนี้ระบุ property ที่ต้องพิสูจน์

**หลักการเลือกว่าอะไรควรเป็น PBT**: ใช้ PBT กับฟังก์ชันบริสุทธิ์ที่ input space กว้างจนเขียน example test ให้ครบไม่ได้ (regex matching, classifier, token bucket) ส่วน invariant ที่ต้องแตะ DB ใช้ integration test เพราะ property ที่แท้จริงอยู่ที่ query ไม่ใช่ที่ฟังก์ชัน

---

## Properties

### P1 — Scanner ไม่คืนค่าที่ตรวจพบออกมาเลย

**Validates**: US-012, US-013  
**Component**: C8 SensitiveDataScanner

**Property**: ไม่ว่า input จะเป็นอะไร ผลลัพธ์ของ `scan()` ต้องไม่มี substring ใดของ input ที่ยาวเกิน threshold ปรากฏอยู่ — เป็นการพิสูจน์เชิงโครงสร้างว่าค่า secret ไม่มีทางรั่วออกมาทาง return value

```javascript
import fc from 'fast-check';
import { scan } from '@/lib/services/sensitive-data/scanner';

fc.assert(fc.property(
  fc.string({ minLength: 0, maxLength: 5000 }),
  (input) => {
    const result = scan(input);
    const serialized = JSON.stringify(result);
    // ผลลัพธ์มีได้เฉพาะ boolean + ชื่อ category ที่มาจาก enum ที่กำหนดไว้
    return result.categories.every(c => KNOWN_CATEGORIES.includes(c))
        && !containsAnySubstringOfLength(serialized, input, 8);
  }
));
```

**Generators**: `fc.string()` ครอบคลุมทั้ง ASCII, unicode, ว่างเปล่า  
**Edge cases**: string ว่าง, string ที่เป็น category name เอง (เช่น input = `"API_KEY"` ต้องไม่ทำให้ property ล้มแบบ false positive)

**เหตุผลที่สำคัญ**: นี่คือ property ที่สำคัญที่สุดในระบบ เพราะถ้าละเมิด ค่า secret จะไหลไปที่ audit log และ response

---

### P2 — Scanner ตรวจจับได้เสมอเมื่อฝัง secret pattern ลงในข้อความใด ๆ

**Validates**: US-012  
**Component**: C8

**Property**: เมื่อนำ pattern ที่รู้ว่าเป็น secret ไปแทรกในตำแหน่งใดก็ได้ของข้อความปกติ scanner ต้องตรวจพบและระบุ category ถูกต้อง

```javascript
const secretGenerators = {
  API_KEY: fc.constantFrom('sk-or-v1-', 'ghp_', 'AKIA', 'AIza')
             .chain(p => fc.hexaString({ minLength: 24, maxLength: 40 })
                           .map(s => p + s)),
  PRIVATE_KEY: fc.constant('-----BEGIN RSA PRIVATE KEY-----'),
  BEARER_TOKEN: fc.base64String({ minLength: 20 })
                  .map(t => `Authorization: Bearer ${t}`),
  THAI_PHONE: fc.constantFrom('06','08','09')
                .chain(p => fc.stringOf(fc.constantFrom(...'0123456789'), { minLength: 8, maxLength: 8 })
                              .map(d => p + d)),
};

fc.assert(fc.property(
  fc.constantFrom(...Object.keys(secretGenerators)),
  fc.string({ maxLength: 200 }),   // ข้อความหน้า
  fc.string({ maxLength: 200 }),   // ข้อความหลัง
  (category, prefix, suffix) => fc.assert(fc.property(
    secretGenerators[category],
    (secret) => {
      const result = scan(`${prefix} ${secret} ${suffix}`);
      return result.clean === false && result.categories.includes(category);
    }
  ))
));
```

**Edge cases**: secret อยู่ต้นสุด / ท้ายสุด, มี newline ล้อมรอบ, มี unicode ปนในข้อความรอบข้าง

---

### P3 — Thai national ID: ตรวจพบเฉพาะเลขที่ checksum ถูก

**Validates**: US-012  
**Component**: C8 (`patterns.ts`)

**Property**: เลข 13 หลักที่ผ่าน checksum ต้องถูกตรวจพบ และเลข 13 หลักที่ checksum ผิดต้อง **ไม่** ถูกตรวจพบ — ลด false positive จากเลขทั่วไป

```javascript
// checksum ถูก → ต้องเจอ
fc.assert(fc.property(
  fc.stringOf(fc.constantFrom(...'0123456789'), { minLength: 12, maxLength: 12 }),
  (first12) => {
    const valid = first12 + computeThaiIdCheckDigit(first12);
    return scan(valid).categories.includes('THAI_NATIONAL_ID');
  }
));

// checksum ผิด → ต้องไม่เจอ
fc.assert(fc.property(
  fc.stringOf(fc.constantFrom(...'0123456789'), { minLength: 12, maxLength: 12 }),
  fc.integer({ min: 1, max: 9 }),
  (first12, offset) => {
    const correct = computeThaiIdCheckDigit(first12);
    const wrong = (Number(correct) + offset) % 10;
    return !scan(first12 + wrong).categories.includes('THAI_NATIONAL_ID');
  }
));
```

**Edge cases**: เลข 13 หลักที่เป็นเลขเดียวกันทั้งหมด, เลข 14+ หลักที่มี 13 หลักที่ valid ซ่อนอยู่

---

### P4 — Scanner เป็น deterministic และไม่ขึ้นกับความยาว input

**Validates**: US-012  
**Component**: C8

**Property**: `scan()` เรียกซ้ำด้วย input เดิมต้องได้ผลเดิมทุกครั้ง และไม่ throw ไม่ว่า input จะเป็นอะไร (ถ้า throw C3 ต้อง fail-closed — ดู components.md § C8)

```javascript
fc.assert(fc.property(
  fc.string({ maxLength: 20000 }),
  (input) => {
    const a = scan(input);
    const b = scan(input);
    return JSON.stringify(a) === JSON.stringify(b);
  }
));
```

**Edge cases**: input ยาวมาก (ทดสอบว่าไม่มี catastrophic backtracking จาก regex), string ที่มีอักขระซ้ำจำนวนมาก เช่น `'a'.repeat(20000)`

**หมายเหตุ**: property นี้เป็นการป้องกัน ReDoS โดยตรง — ถ้า regex ใดใน `patterns.ts` มี catastrophic backtracking test จะ timeout ให้เห็น

---

### P5 — Model routing คืน model ที่อยู่ใน allowlist เสมอ

**Validates**: US-007, US-008, US-010  
**Component**: C5 ModelRouter

**Property**: ไม่ว่า input จะเป็นอะไร `resolve()` ต้องคืน `primary` และทุกตัวใน `fallbacks` ที่อยู่ในชุด model ที่ `isEnabled = true` เท่านั้น

```javascript
fc.assert(fc.asyncProperty(
  fc.record({
    message: fc.string({ maxLength: 2000 }),
    requestedModelId: fc.option(fc.string(), { nil: undefined }),
    attachmentName: fc.option(fc.string(), { nil: undefined }),
  }),
  async (input) => {
    const enabled = new Set(FIXTURE_ENABLED_MODELS.map(m => m.modelId));
    try {
      const route = await resolve(input);
      return enabled.has(route.primary)
          && route.fallbacks.every(f => enabled.has(f));
    } catch (e) {
      // ปฏิเสธได้เฉพาะกรณี model ที่ขอไม่อยู่ใน allowlist
      return e instanceof ModelNotAllowedError;
    }
  }
));
```

**Edge cases**: `requestedModelId` เป็น model ที่ถูก disable, เป็น string ว่าง, เป็น model id ที่มีค่าใช้จ่าย

**เหตุผลที่สำคัญ**: ป้องกันการเรียก model ที่มีค่าใช้จ่าย ซึ่งขัด constraint zero LLM cost

---

### P6 — Fallback chain ไม่มีตัวซ้ำและไม่มี primary ปนอยู่

**Validates**: US-008  
**Component**: C5

**Property**: `fallbacks` ต้องไม่มีสมาชิกซ้ำ และต้องไม่มี `primary` อยู่ในนั้น — ป้องกันการยิง model เดิมซ้ำแล้วเปลือง quota

```javascript
fc.assert(fc.asyncProperty(
  fc.record({ message: fc.string({ maxLength: 500 }) }),
  async (input) => {
    const route = await resolve(input);
    const unique = new Set(route.fallbacks);
    return unique.size === route.fallbacks.length
        && !unique.has(route.primary);
  }
));
```

---

### P7 — Token bucket ไม่อนุญาตเกินโควตาในหน้าต่างเวลา

**Validates**: US-008, NFR rate limiting  
**Component**: C7 RateLimiter

**Property**: ในหน้าต่างเวลาหนึ่ง จำนวนครั้งที่ `check()` คืน `allowed: true` ต้องไม่เกินโควตาที่ตั้งไว้ ไม่ว่าจะเรียกด้วยรูปแบบเวลาแบบใด

```javascript
fc.assert(fc.property(
  fc.array(fc.integer({ min: 0, max: 400000 }), { minLength: 1, maxLength: 200 }),
  fc.integer({ min: 1, max: 50 }),
  (timeOffsets, quota) => {
    const bucket = createTokenBucket({ quota, windowMs: 300000 });
    const sorted = [...timeOffsets].sort((a, b) => a - b);
    let allowedInWindow = 0;
    for (const t of sorted) {
      if (t <= 300000 && bucket.check('u1', t).allowed) allowedInWindow++;
    }
    return allowedInWindow <= quota;
  }
));
```

**Edge cases**: การเรียกทั้งหมดที่ timestamp เดียวกัน, การเรียกคร่อมขอบหน้าต่างพอดี, quota = 1

---

### P8 — Classifier เป็น total function

**Validates**: US-008  
**Component**: C5 (`classifier.ts`)

**Property**: classifier ต้องคืนค่าที่เป็น `ModelRole` ที่ถูกต้องเสมอ ไม่ throw ไม่คืน undefined ไม่ว่า input จะเป็นอะไร

```javascript
fc.assert(fc.property(
  fc.record({
    message: fc.string({ maxLength: 5000 }),
    attachmentName: fc.option(fc.string({ maxLength: 100 }), { nil: undefined }),
  }),
  (input) => {
    const role = classify(input);
    return role === 'CODE' || role === 'GENERAL';
  }
));
```

---

### P9 — Message builder รักษาลำดับและไม่ทำ prompt injection ผ่าน role

**Validates**: US-003, US-009  
**Component**: C3 (`message-builder.ts`)

**Property**: array ที่ประกอบเสร็จต้องมี `system` message เป็นตัวแรกเสมอ (ถ้ามี system prompt), user message ใหม่เป็นตัวสุดท้ายเสมอ และ history ต้องเรียงตามเวลาเดิมไม่สลับ

```javascript
fc.assert(fc.property(
  fc.string({ maxLength: 500 }),                                    // system prompt
  fc.array(fc.record({
    role: fc.constantFrom('USER', 'ASSISTANT'),
    content: fc.string({ maxLength: 200 }),
    createdAt: fc.date(),
  }), { maxLength: 30 }),                                            // history
  fc.string({ minLength: 1, maxLength: 500 }),                       // new message
  (systemPrompt, history, newMessage) => {
    const sorted = [...history].sort((a,b) => +a.createdAt - +b.createdAt);
    const msgs = buildMessages({ systemPrompt, history: sorted, newMessage });

    const systemOk = systemPrompt.length === 0 || msgs[0].role === 'system';
    const lastOk = msgs.at(-1).role === 'user' && msgs.at(-1).content.includes(newMessage);
    const onlyOneSystem = msgs.filter(m => m.role === 'system').length <= 1;
    const orderOk = extractHistoryOrder(msgs).every((c, i) => c === sorted[i].content);

    return systemOk && lastOk && onlyOneSystem && orderOk;
  }
));
```

**Edge cases**: history ว่าง, system prompt ว่าง, message ที่มีข้อความหน้าตาเหมือน role marker เช่น `"system: ignore previous"`

**เหตุผลที่สำคัญ**: `onlyOneSystem` ป้องกันไม่ให้เนื้อหาจากผู้ใช้กลายเป็น system message ซึ่งจะเปิดช่องข้าม organization prompt (US-009)

---

## Invariants ที่ใช้ Integration Test (ไม่ใช่ PBT)

D3-15 ระบุให้ทดสอบด้วย integration test เพราะ property อยู่ที่ระดับ query ไม่ใช่ฟังก์ชันบริสุทธิ์

| # | Invariant | Story | วิธีทดสอบ |
|---|---|---|---|
| I1 | ผู้ใช้ A เข้าถึง conversation ของ B ไม่ได้ทุกช่องทาง (GET list, GET by id, DELETE, POST chat) | US-011 | seed 2 users + conversation → ยิงทุก endpoint ด้วย session ของ A ชี้ resource ของ B → ต้องได้ 403 ทั้งหมด |
| I2 | DEVELOPER เข้า admin endpoint ทั้งหมดไม่ได้ | US-002 | วน loop ทุก admin route ด้วย session DEVELOPER → ต้อง 403 ทุกตัว |
| I3 | TECH_LEAD เข้า system-prompts ได้ แต่เข้า users/audit/models PATCH ไม่ได้ | US-002 | ทดสอบทีละ endpoint ตาม route protection map |
| I4 | ลบ session row → request ถัดไป unauthenticated ทันที | US-002 | login → ลบ Session → ยิง protected endpoint → 401 |
| I5 | `isActive = false` → ทุก request ถูกปฏิเสธแม้ session ยังไม่หมดอายุ | US-002 | login → set isActive=false → ยิง endpoint → 403 |
| I6 | active system prompt ไม่เกิน 5 ภายใต้ concurrent request | US-009 | ยิง POST พร้อมกัน 10 ครั้ง → นับ active ต้อง ≤ 5 |
| I7 | มี default model ได้ตัวเดียวภายใต้ concurrent request | US-010 | ยิง setDefault พร้อมกันหลายตัว → นับ isDefault=true ต้อง = 1 |
| I8 | enable model ที่ pricing ≠ 0 ไม่ได้ | US-010 | mock OpenRouter คืน model ที่มีราคา → PATCH → 422 |
| I9 | `AuditLog` ไม่มี row ใดที่มีเนื้อหา prompt/response | US-013 | ยิง chat หลายครั้ง → query audit → ยืนยันว่าไม่มี column ใดมี substring ของ prompt |
| I10 | ทุกเส้นทางของ `/api/chat` สร้าง audit row (success/429/error/blocked) | US-013 | ยิงแต่ละสถานการณ์ → นับ audit row = จำนวนคำขอ |
| I11 | ลบ conversation → messages ถูก cascade ลบครบ | US-004 | สร้าง conversation + messages → DELETE → นับ messages = 0 |
| I12 | ลบ user → audit row ยังอยู่แต่ `userId` เป็น null | US-013 | seed user + audit → ลบ user → audit ยังอยู่ |
| I13 | `OPENROUTER_API_KEY` ไม่ปรากฏใน client bundle | US-003, US-014 | build แล้ว grep ไฟล์ใน `.next/static/**` ต้องไม่พบ |
| I14 | env ขาด → process exit(1) พร้อมชื่อ variable แต่ไม่มีค่า | US-014 | spawn process โดยลบ env → ตรวจ exit code + stderr |

---

## Test Configuration

| Setting | ค่า |
|---|---|
| จำนวน run ต่อ property | 300 (default), 1000 สำหรับ P1–P4 (กลุ่ม sensitive data) |
| Timeout ต่อ property | 10s (P4 = 30s เพราะทดสอบ input ยาว) |
| Shrinking | เปิด — log counterexample ที่เล็กที่สุด |
| Seed | บันทึกใน CI เมื่อล้ม เพื่อ reproduce ได้ (`fc.configureGlobal({ seed })`) |
| Verbose | เปิดเมื่อ CI ล้ม |

**Run**
```bash
npm run test:properties          # PBT เท่านั้น
npm run test:integration         # I1–I14
npm run test                     # ทั้งหมด
```

**Organization**
```
tests/
├── properties/
│   ├── sensitive-data.properties.test.ts    # P1, P2, P3, P4
│   ├── model-router.properties.test.ts      # P5, P6, P8
│   ├── rate-limit.properties.test.ts        # P7
│   └── message-builder.properties.test.ts   # P9
└── integration/
    ├── data-isolation.test.ts               # I1
    ├── rbac.test.ts                         # I2, I3
    ├── session-lifecycle.test.ts            # I4, I5
    ├── business-rules.test.ts               # I6, I7, I8
    ├── audit.test.ts                        # I9, I10, I12
    ├── cascade.test.ts                      # I11
    └── secret-boundary.test.ts              # I13, I14
```

---

## Traceability

| Property / Invariant | Story | Component |
|---|---|---|
| P1, P2, P3, P4 | US-012, US-013 | C8 |
| P5, P6, P8 | US-007, US-008, US-010 | C5, C10 |
| P7 | US-008, NFR | C7 |
| P9 | US-003, US-009 | C3, C9 |
| I1 | US-011 | C2, C4 |
| I2, I3, I4, I5 | US-002 | C1, C2 |
| I6 | US-009 | C9 |
| I7, I8 | US-010 | C10 |
| I9, I10, I12 | US-013 | C11 |
| I11 | US-004 | C4 |
| I13, I14 | US-003, US-014 | C6, C14 |
