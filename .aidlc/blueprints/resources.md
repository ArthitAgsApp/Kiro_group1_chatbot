# External Resources

## Design Resources
- **Design tool**: N/A (ไม่มี Figma, ใช้ HTML mockup)
- **Design system docs**: shadcn/ui (https://ui.shadcn.com/)
- **Wireframes/mockups**: `ui-mockup.html` (HTML static mockup ของ chat interface)

## API Resources
- **OpenAPI/Swagger spec**: จะสร้างใน design phase
- **GraphQL schema**: N/A
- **Existing API docs**: N/A

## Knowledge Resources
- **Documentation**: `initial-requirements/project-requirements/Usecase 1 - Chat bot LLM.md`
- **Internal wiki**: N/A
- **Reference implementations**: OpenWebUI (existing Docker deployment)

## Available Tools
- [x] Web search
- [x] AWS documentation MCP
- [x] AWS pricing MCP
- [x] draw.io diagram MCP
- [ ] Design tool MCP server

## Notes
- OpenWebUI ติดตั้งอยู่บน self-hosted Docker แล้ว — ใช้เป็น reference สำหรับ UX patterns
- Amazon Bedrock อยู่ใน ap-southeast-1 — ต้องเช็ค model availability
- UI Mockup (HTML) แสดง layout หลักของ chat interface: sidebar (history), main chat area, right panel (context/model)
