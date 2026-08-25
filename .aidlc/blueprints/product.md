# Product

## Summary
AGS AI Developer Assistant — Enterprise LLM Gateway & Web Chat สำหรับ developer team. เชื่อมต่อ OpenRouter (free tier models) รองรับ multi-model routing, per-user data isolation, audit logging. Greenfield, scope: new product, workshop scale.

## Overview
AGS (Software House ดูแล enterprise systems ให้ PKG Finance) ต้องการ AI-powered development platform ที่ให้ developer ใช้งาน LLM ผ่าน web chat interface ได้อย่างปลอดภัยภายในองค์กร. ระบบ route คำถามไปยัง model ที่เหมาะสม (Claude 3.5 Sonnet สำหรับ code generation, Bedrock models สำหรับ general Q&A), รักษา conversation history, ใช้ organization-level system prompts, และ track usage per team/project.

## Problem Statement
- Developer ไม่มี AI assistant ที่ปลอดภัยสำหรับใช้ในองค์กร (data privacy concern)
- ต้องการ centralized LLM gateway ที่ควบคุม access, track usage, enforce coding standards
- ต้องรองรับ concurrent usage 50-100 คน โดยไม่ละเมิด PDPA และ data confidentiality

## Target Users

| User Type | Description | Primary Goal |
|-----------|-------------|--------------|
| Platform Admin | จัดการ license, team access, usage quota, billing | ควบคุมการใช้งานและต้นทุน |
| Product Owner / BA | เขียน requirement/user story | แปลง requirement เป็น spec ด้วย AI |
| Tech Lead / Architect | กำหนด coding standards, review | ตรวจสอบคุณภาพ AI output |
| Backend Developer | ใช้ AI generate API, logic, tests | เพิ่ม velocity ในการเขียนโค้ด |
| Frontend Developer | ใช้ AI generate React components | สร้าง UI จาก design/mockup เร็วขึ้น |
| DevSecOps Engineer | security scanning, IaC, pipeline | Shift-left security automation |
| AI/ML Engineer | จัดการ model routing, integration | ดูแล AI infrastructure |
| Security Analyst (Red Team) | threat modeling, pentest assist | ค้นหาช่องโหว่ด้วย AI |
| Security Operations (Blue Team) | log analysis, alert triage | ตอบสนอง incident เร็วขึ้น |

## Key Features

| Feature Area | Description |
|-------------|-------------|
| Web Chat Interface | Chat UI สำหรับถาม-ตอบกับ LLM พร้อม streaming response (ตาม ui-mockup.html) |
| Multi-Model Routing | Route requests ไปยัง free model ที่เหมาะสมตาม task type + fallback เมื่อ rate limited |
| Conversation History | เก็บประวัติสนทนา per-user |
| Data Isolation | แยก conversation/message ต่อ user แบบ server-side enforcement |
| System Prompts | Organization-level prompts (coding standards, security rules) |
| Audit Logging | บันทึกทุก AI interaction + auth event + admin action (ไม่เก็บเนื้อหา prompt) |
| Sensitive Data Detection | ตรวจ credentials/PII ก่อนส่งออกไปยัง provider ภายนอก |
| File Upload Context | Upload source code, API specs, docs เป็น context (≤1MB) |
| RBAC | Role-based access control 3 roles แบบ default-deny |

## Domain Language

| Term | Definition | Example |
|------|-----------|---------|
| LLM Gateway | ระบบ proxy ที่รับ request แล้ว route ไปยัง LLM model ที่เหมาะสม | OpenWebUI → Bedrock |
| Model Routing | การตัดสินใจว่า request ควรส่งไป model ไหน | Code gen → Claude, Q&A → Mistral |
| System Prompt | คำสั่งระดับองค์กรที่ inject เข้าไปทุก conversation | "ตอบตาม AGS coding standard" |
| Context Window | จำนวน token สูงสุดที่ model รับได้ | 200K tokens |
| Tenant | หน่วยแยก isolation (ระดับ user ใน MVP) | User: somchai@ags.local |
| Free tier | ระดับบริการของ OpenRouter ที่ไม่มีค่าใช้จ่าย แต่มี rate limit | `minimax/minimax-m3:free` |
| Model allowlist | รายชื่อ model ID ที่ระบบอนุญาตให้เรียก (ฝั่ง server) | เฉพาะ model ที่ pricing = 0 |
| Guardrail model | โมเดลที่ใช้ตรวจเนื้อหาก่อน/หลังส่ง ไม่ใช่ตอบคำถาม | `nemotron-3.5-content-safety:free` |

## Success Criteria

**MVP (workshop scale)**

| Metric | Target |
|--------|--------|
| Response time P95 | ≤ 15 seconds (ขึ้นกับ free tier queue) |
| Concurrent users | 5-10 developers |
| Uptime | best effort |
| Data isolation | conversation แยกต่อ user แบบ server-side enforcement |
| Audit coverage | ทุก AI interaction + auth event + admin action |

**Deferred (production target)**

| Metric | Target | หมายเหตุ |
|--------|--------|---------|
| Response time P95 | ≤ 5 seconds | ต้องย้ายไป paid tier หรือ self-hosted |
| Concurrent users | 50-100 developers | free tier rate limit ไม่รองรับ |
| Uptime SLA | ≥ 99.5% | ต้องมี provider SLA |
| Data residency | ap-southeast-1 | OpenRouter ควบคุม region ไม่ได้ |

## Constraints & Assumptions

**Constraints:**
- ข้อมูลลูกค้า PKG Finance = confidential (PDPA compliance) — ห้ามส่งเข้า prompt
- **Zero LLM cost** — ใช้เฉพาะ OpenRouter free tier models
- MVP ≤ 3 เดือน — ห้าม over-engineer
- AI output ต้องสอดคล้อง AGS coding standard (ผ่าน system prompts)
- API key ต้องอยู่ฝั่ง backend เท่านั้น

**Known Limitations (ยอมรับในบริบท workshop):**
- **Data residency ไม่รับประกัน** — OpenRouter route ไป provider ทั่วโลก
- **Free tier rate limits** — throughput ไม่เหมาะกับ production load
- **No-training guarantee ไม่ครบ** — บาง free provider อาจเก็บ prompt

**Assumptions:**
- มีบัญชี OpenRouter + API key ที่ใช้ได้
- Developer ใช้ VS Code / JetBrains
- มี Requirement + UI Mockup พร้อมก่อน sprint
- ไม่มี legacy code/data migration

## Project Type
- **Type**: Greenfield
- **Scope**: New product
