# Personas

## Summary
- **User Types**: 4 personas (MVP focus)
- **Key Roles**: Backend Developer, Frontend Developer, Tech Lead, Platform Admin
- **Design Implications**: RBAC needed, responsive web UI, context-aware responses, multi-model support

## Overview
MVP ของ AGS AI Developer Assistant มุ่งเน้นให้บริการ developer team เป็นหลัก โดยมี 4 persona หลักที่จะใช้งานระบบ

---

## Somchai — Backend Developer

**Role**: Backend Developer

**Goals**:
- ใช้ AI ช่วย generate API code (NestJS) จาก OpenAPI spec ให้เร็วขึ้น
- ให้ AI ช่วยเขียน unit test และ review code logic
- ถามคำถาม architecture/design patterns ได้ทันที

**Pain Points**:
- ต้อง copy-paste code ไปใส่ ChatGPT ภายนอก (data privacy concern)
- ไม่มี AI ที่เข้าใจ coding standards ของทีม
- ต้องสลับหน้าจอเพื่อค้นหาข้อมูล API/design

**User Journey**: เข้าหน้า Chat → เลือก/attach context (repo/spec) → พิมพ์คำสั่ง → ได้ code output → copy ไปใช้

**Implications**: ต้องรองรับ code block rendering, syntax highlighting, file attachment, และ route ไปยัง model ที่เก่งด้าน code (`z-ai/glm-5.2:free` — coding index 68.8 สูงสุดในกลุ่มฟรี)

---

## Apinya — Frontend Developer

**Role**: Frontend Developer

**Goals**:
- ใช้ AI สร้าง React components จาก design/mockup
- ให้ AI ช่วยแก้ CSS/Tailwind issues
- ถามเรื่อง accessibility, responsive patterns

**Pain Points**:
- ต้องเขียน boilerplate ซ้ำ ๆ สำหรับ component แต่ละตัว
- ไม่มี AI ที่รู้จัก design system ของทีม
- ต้องใช้ external AI tools ที่ไม่ปลอดภัย

**User Journey**: เข้าหน้า Chat → แนบ mockup/design spec → ขอ AI generate component → review + ปรับแก้ → ใช้งาน

**Implications**: ต้องรองรับ file upload (text-based, ≤1MB ตาม free tier limit), conversation history สำหรับ iterative refinement, model ที่มี context window กว้าง (`minimax/minimax-m3:free` — 1M context)

---

## Kritsada — Tech Lead / Architect

**Role**: Tech Lead / Architect

**Goals**:
- ใช้ AI ช่วย review architecture decisions
- ตั้ง system prompts/coding standards ให้ทีมใช้ร่วมกัน
- ติดตาม AI usage ของทีม (quality assurance)

**Pain Points**:
- ไม่มีเครื่องมือ enforce coding standards ผ่าน AI
- ต้อง review code ที่ AI generate ทุกชิ้น — time-consuming
- ไม่เห็นภาพรวมว่าทีมใช้ AI อย่างไร

**User Journey**: ตั้งค่า system prompts → monitor ทีม → เข้า chat ถาม architecture questions → review AI suggestions

**Implications**: ต้องมี admin panel สำหรับ system prompt management, audit log view, organization-level configurations

---

## Manee — Platform Admin

**Role**: Platform Admin

**Goals**:
- จัดการ user access (เพิ่ม/ลบ user, กำหนด role)
- ดูแล model configurations (allowlist ของ free models, default model, routing rules)
- ตรวจสอบ audit log และ compliance

**Pain Points**:
- ไม่มี centralized management สำหรับ AI tools
- ไม่ทราบ usage pattern / cost distribution
- ต้อง manually manage access ผ่านหลายระบบ

**User Journey**: Login → Admin Dashboard → จัดการ users/models → ดู usage metrics → ตั้งค่า policies

**Implications**: ต้องมี admin dashboard แยก, RBAC system (default-deny), audit log view, model allowlist configuration UI

---

## Design Implications

- **Architecture**: RBAC 3 roles (Admin / TechLead / Developer) แบบ default-deny + model routing layer ที่เรียก OpenRouter ฝั่ง backend เท่านั้น
- **UI/UX**: Chat interface เป็น primary screen (ตาม mockup), Admin panel เป็น secondary, Responsive web
- **Data & Privacy**: แยก conversation per user (server-side enforcement), audit log ทุก interaction โดยไม่เก็บเนื้อหา prompt, sensitive data detection ก่อนส่งออก
- **Free tier constraint**: ทุก persona ต้องรับรู้ว่า response อาจช้าหรือถูก rate limit — UI ต้องมี loading state, retry, และข้อความ rate-limit ที่เข้าใจง่าย
