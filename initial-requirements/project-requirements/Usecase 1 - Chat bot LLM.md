# APP-01B — AGS AI-Powered Development Platform: Enterprise LLM Gateway & Web Chat Developer Assistant

## INTRODUCTION APP / USECASE

| Field | Value |
|---|---|
| **App ID:** | APP-01B |
| **App / Usecase Name:** | AGS AI-Powered Development Platform — Enterprise LLM Gateway & Web Chat Developer Assistant (OpenWebUI + Kiro + Amazon Bedrock) |
| **Usecase Type:** (Greenfield/Brownfield) | Greenfield |
| **Usecase Type (Option)** | Greenfield prep.<br>- Business Requirement / Product Vision doc<br>- User Story / Use Case + Acceptance Criteria<br>- UI/UX Mockup (Figma) + Design System<br>- Target Architecture & Data Model (ERD) draft<br>- API Contract (OpenAPI 3.1) + Integration spec<br>- Coding Standard, Security & Compliance baseline<br>- Non-Functional Requirement (Performance / Security / SLA) |
| **Related Systems:** | GitLab AGS (Internal SCM), AWS CodePipeline, GitHub Actions CI/CD, Amazon Bedrock (LLM backend), AWS Cognito (Identity), Prometheus/Grafana/Loki (Observability Stack)<br>Dependency: ไม่ขึ้นกับ APP-01A หรือ APP-01C โดยตรง - เป็น LLM Gateway/Chat Assistant อิสระที่ระบบอื่น (เช่น APP-01C) อาจเรียกใช้งานผ่าน API ในอนาคต |
| **Systems Scope:** | ขอบเขตการใช้งาน OpenWebUI + Amazon Bedrock เป็น Enterprise LLM Gateway และ Web Chat Developer Assistant: ใช้ OpenWebUI เป็น frontend gateway เชื่อมต่อ Kiro + Amazon Bedrock (Claude 3.5 Sonnet, Mistral, Llama) รองรับ developer team 50-100 คน concurrent, custom system prompts per project, model routing, usage tracking per team พร้อม embedded AI chat interface ใน internal developer portal สำหรับตอบคำถาม architecture, review PR, explain design decision, generate unit tests, suggest refactoring — context-aware ด้วย repository indexing |
| **Definitions:** | Agentic AI = AI system ที่สามารถวางแผน ตัดสินใจ และดำเนินการ multi-step tasks ได้อัตโนมัติ \| Kiro = AWS AI-powered agentic IDE for software development \| Brownfield = development บน existing system/codebase ที่มีอยู่แล้ว \| Greenfield = development ระบบใหม่ตั้งแต่ต้น \| Context Window = จำนวน token สูงสุดที่ AI model รับได้ใน single prompt (code + instructions) \| OpenWebUI = open-source web UI สำหรับ LLM models (Ollama/OpenAI compatible) \| SAST = Static Application Security Testing \| DAST = Dynamic Application Security Testing \| RAG = Retrieval Augmented Generation — AI ดึงข้อมูลจาก knowledge base ก่อนตอบ \| MCP = Model Context Protocol — standard สำหรับ AI tools integration |

## OVERVIEW DESCRIPTION

| Field | Value |
|---|---|
| **Product Perspective:** | AGS เป็น Software House ที่ดูแล enterprise systems ให้ลูกค้าการเงิน (PKG Finance) และหน่วยงานอื่น บน AWS infrastructure ขนาดใหญ่ (22 EC2 + OpenSearch + RDS + Lambda) กำลังเริ่ม product line ใหม่ (Greenfield) ให้ลูกค้ากลุ่มการเงิน โดยเริ่มจาก empty repository ไม่มี legacy codebase เป็นข้อจำกัดในการออกแบบ ต้องการประเมิน Kiro Agentic AI เป็น primary AI development tool ระดับ production สำหรับทีม developer 50+ คน ครอบคลุมตั้งแต่ requirement → architecture → code → test → deploy เพื่อเพิ่ม velocity, code quality, security posture และป้องกันการเกิด technical debt ตั้งแต่วันแรก |
| **User Classes:** | • Platform Admin: จัดการ Kiro license, team access, usage quota, billing<br>• Product Owner / BA: เขียน requirement/user story ให้ Kiro แปลงเป็น spec + acceptance criteria<br>• Tech Lead / Architect: กำหนด coding standards, review AI suggestions, approve target architecture<br>• Backend Developer: ใช้ Kiro generate API จาก OpenAPI contract, business logic, write unit tests<br>• Frontend Developer: ใช้ Kiro generate React components จาก Figma mockup / design system<br>• DevSecOps Engineer: ใช้ Kiro สำหรับ security scanning, IaC generation, pipeline config<br>• AI/ML Engineer: integrate Kiro กับ OpenWebUI + Bedrock, manage model routing<br>• Security Analyst (Red Team): ใช้ AI agent สำหรับ threat modeling, pentest assistance<br>• Security Operations (Blue Team): AI-assisted log analysis, alert triage, IR playbook generation |
| **Assumptions & Constraints:** | **ASSUMPTIONS:**<br>• AGS มี AWS account ที่ active อยู่แล้ว region ap-southeast-1 (Singapore)<br>• Developer team ใช้ VS Code / JetBrains IDEs เป็นหลัก<br>• OpenWebUI ติดตั้งอยู่บน self-hosted Docker infrastructure แล้ว<br>• Source code ของโปรเจกต์ใหม่เก็บใน GitLab self-hosted (internal) และ GitHub organization<br>• เริ่มจาก empty repository — ไม่มี legacy code/data migration เป็นข้อจำกัด<br>• มี Requirement/User Story + UI Mockup (Figma) + API contract draft พร้อมก่อนเริ่ม sprint<br><br>**CONSTRAINTS:**<br>• ข้อมูลลูกค้า (PKG Finance) = data confidential — ต้อง evaluate Kiro data privacy/isolation<br>• ต้องการ context window ≥ 200K tokens เพื่อรองรับ full project context (spec + design system + API contract)<br>• Concurrent users: 50-100 developers ใช้งานพร้อมกัน ต้องการ SLA ≥ 99.5%<br>• Time-to-market: ต้อง deliver MVP ภายใน 3 เดือน — ห้าม over-engineer architecture<br>• Architecture/code ที่ AI generate ต้องสอดคล้อง AGS reference architecture และ coding standard<br>• PDPA compliance: code ที่มีข้อมูลส่วนบุคคลต้องไม่ถูก sent to external AI without review<br>• Budget constraint: evaluate ROI — dev velocity gain vs licensing cost |

## TECH STACK

| Layer | Details |
|---|---|
| **FRONTEND:** | React 18 (TypeScript) + Next.js 14 (App Router) + Tailwind CSS + shadcn/ui — greenfield standard stack<br>Design System: Figma → shadcn/ui component library (AI-generated จาก mockup)<br>OpenWebUI (LLM frontend) — evaluate Kiro web chat integration |
| **BACKEND:** | Node.js 20 LTS (TypeScript) + NestJS / Go 1.22 — greenfield service stack<br>Python 3.11 + FastAPI — AI services layer<br>API-first: OpenAPI 3.1 contract → AI-generated server stub + client SDK<br>n8n (workflow automation), Logstash 7.x (ETL pipeline) |
| **DATABASE:** | PostgreSQL 15 + Prisma ORM (primary OLTP), Redis 7 (cache/session)<br>OpenSearch 2.x (search + analytics)<br>DynamoDB (Lambda state storage)<br>Schema/ERD ออกแบบใหม่ทั้งหมดจาก domain model — ไม่มี data migration จากระบบเดิม |
| **Infrastructure:** | AWS: EC2, RDS, OpenSearch, Lambda, API Gateway, S3, Cognito, CloudFront<br>Containers: Docker + Docker Compose, Kubernetes (EKS / Hetzner k8s cluster)<br>CI/CD: GitLab CI, GitHub Actions, AWS CodePipeline — pipeline สร้างใหม่พร้อมโปรเจกต์<br>Observability: Prometheus + Grafana + Loki (instrument ตั้งแต่ day 1)<br>CDN/Security: Cloudflare (Zero Trust, Tunnels, WAF), GuardDuty, VPC Flow Logs |
| **Policies:** | AWS Bedrock + Kiro Agentic AI (evaluate)<br>OpenWebUI (self-hosted) — LLM routing gateway<br>IaC: Terraform / OpenTofu — provision ใหม่ทั้งหมดจาก AI-generated module<br>Secret Management: AWS Secrets Manager (standard ตั้งแต่วันแรกของโปรเจกต์)<br>Security: TruffleHog, Nuclei, OWASP ZAP — shift-left ใน CI ตั้งแต่ commit แรก |

## FUNCTIONAL REQUIREMENTS (FR)

| FR# | Topic | Function Name | Function Detail | Note |
|---|---|---|---|---|
| FR-02 | OpenWebUI + LLM Platform Integration | Enterprise LLM Gateway — Kiro + OpenWebUI + Amazon Bedrock | WHEN developer accesses OpenWebUI web interface,<br>THE SYSTEM SHALL:<br>• Route LLM requests to Kiro Agentic AI OR Amazon Bedrock models (Claude 3.5, Mistral, Llama 3) based on task type (code generation → Kiro, general Q&A → Bedrock)<br>• Support simultaneous usage by 50-100 developers with response time ≤ 5 seconds P95<br>• Maintain per-user conversation history and project context isolation<br>• Apply organization-level system prompts (coding standards, security rules)<br>• Track usage per team/project for chargeback reporting<br>• Support file upload: source code, API specs, architecture docs as context<br><br>**CRITICAL QUESTION FOR AWS/MSC:**<br>→ Kiro API compatibility: is there OpenAI-compatible API for OpenWebUI integration?<br>→ Concurrent request limits: Kiro throughput for 100 simultaneous developers?<br>→ Multi-model routing: can Kiro delegate to Bedrock models dynamically?<br>→ Data privacy: does Kiro send code to external training? Enterprise isolation?<br>→ On-premise or VPC deployment option available? | Current: OpenWebUI running on self-hosted Docker<br>Target: OpenWebUI + Kiro + Bedrock as unified AI development platform<br>Users: 50-100 developers in AGS across multiple client projects |

## NON-FUNCTIONAL REQUIREMENTS (NFR)

| FR# | Topic | Function Name | Function Detail | Note |
|---|---|---|---|---|
| NFR-02 | Security & Data Privacy | Enterprise Data Isolation & Compliance | • Data isolation: source code ที่ submit ไป Kiro ต้องไม่ถูกใช้ train model ของ AWS<br>• Encryption: data in-transit (TLS 1.3) และ at-rest (AES-256) ทุก interaction<br>• Audit log: บันทึกทุก AI interaction (user, timestamp, prompt, model used) ≥ 90 วัน<br>• Role-based access: แต่ละ developer เข้าถึงได้เฉพาะ project ที่ assigned<br>• PDPA compliance: ห้าม prompt ที่มีข้อมูลส่วนบุคคลของลูกค้า (PKG Finance)<br>• VPC deployment: evaluate option ติดตั้ง Kiro ใน private VPC (no internet egress)<br><br>**QUESTION FOR AWS/MSC:**<br>→ Customer data policy: AWS policy เรื่องการใช้ customer prompts/code สำหรับ training?<br>→ Enterprise isolation: dedicated instance หรือ shared multi-tenant?<br>→ Compliance certifications: Kiro มี ISO 27001, SOC2 Type II, PCI-DSS certification?<br>→ Data residency: data processed ใน region ไหน? (ต้องการ ap-southeast-1 Singapore) | |

## EXCEPTION CASES

| EX# | Topic | Case Name | Case Detail | Note |
|---|---|---|---|---|
| EX-01 | Data Privacy | Sensitive Code Detected in Prompt | กรณี developer ส่ง code ที่มี hardcoded credentials, PII, หรือ API keys ไปยัง Kiro agent:<br>• ระบบต้องตรวจจับ sensitive patterns ก่อน submit (pre-flight check)<br>• แสดง warning และขอ confirmation ก่อน proceed<br>• บันทึก audit log ของ incident<br>• Option: mask sensitive data โดยอัตโนมัติก่อนส่ง<br><br>**QUESTION:** Kiro มี built-in secret detection/masking feature หรือไม่? | |

## BUSINESS RULE

| BR# | Topic | Rule Name | Rule Detail | Note |
|---|---|---|---|---|
| BR-02 | Data Privacy | Production Data Must Not Be Used as AI Training Context | ข้อมูลลูกค้าจริง (PII, financial data, loan records) ต้องไม่ถูกส่งไปยัง Kiro เป็น context<br>ใช้ได้เฉพาะ: anonymized/synthetic data สำหรับ test cases และ examples<br>Developer ต้อง sanitize data ก่อน use as AI context (PDPA requirement)<br><br>**RATIONALE:** PKG Finance = regulated financial entity, PDPA + Bank of Thailand compliance | |

## UI DESIGN

| PAGE | PICTURE |
|---|---|
| OpenWebUI Dashboard — LLM Gateway for 100 Developers | _(image placeholder)_ |
