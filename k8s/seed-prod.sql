-- Seed ModelConfig (LiteLLM models) + default SystemPrompt for production
-- Idempotent: ON CONFLICT DO NOTHING

INSERT INTO "ModelConfig" ("id", "modelId", "name", "contextLength", "isEnabled", "isDefault", "pricing", "category", "createdAt", "updatedAt")
VALUES
  ('mc_deepseek_v4',   'deepseek-v4-cloud',                      'DeepSeek V4',           128000,  true,  true,  0, 'general',   NOW(), NOW()),
  ('mc_kimi_k27',      'kimi-k2.7-code',                         'Kimi K2.7 Code',        128000,  true,  false, 0, 'code',      NOW(), NOW()),
  ('mc_qwen35',        'qwen3.5:cloud',                          'Qwen 3.5',              128000,  true,  false, 0, 'general',   NOW(), NOW()),
  ('mc_minimax_m3',    'minimax-m3',                             'MiniMax M3',            1000000, true,  false, 0, 'general',   NOW(), NOW()),
  ('mc_glm5',          'glm5-cloud',                             'GLM 5 Cloud',           128000,  true,  false, 0, 'code',      NOW(), NOW()),
  ('mc_gemini31',      'openrouter/google/gemini-3.1-flash-lite', 'Gemini 3.1 Flash Lite', 1000000, true,  false, 0, 'general',   NOW(), NOW())
ON CONFLICT ("modelId") DO NOTHING;

INSERT INTO "SystemPrompt" ("id", "name", "content", "isActive", "createdAt", "updatedAt")
VALUES (
  'sp_default',
  'Developer Assistant',
  'You are AGS AI Developer Assistant. You help software developers with coding questions, architecture decisions, debugging, and best practices.

Guidelines:
- Be concise and direct
- Provide code examples when helpful
- Use markdown formatting for readability
- Mention trade-offs when suggesting solutions
- If unsure, say so rather than guessing',
  true,
  NOW(),
  NOW()
)
ON CONFLICT ("id") DO NOTHING;

SELECT (SELECT COUNT(*) FROM "ModelConfig") AS models, (SELECT COUNT(*) FROM "SystemPrompt") AS prompts;
