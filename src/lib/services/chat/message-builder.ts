/**
 * C3 — ChatOrchestrator: Message Builder
 *
 * Property P9: รักษาลำดับและกัน prompt injection ผ่าน role
 * เนื้อหาจากผู้ใช้ต้องไม่กลายเป็น role system ได้
 */

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface BuildOptions {
  systemPrompt: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  userMessage: string;
  maxContextTokens: number;
  attachmentContent?: string;
}

/**
 * Estimate token count (rough: 1 token ≈ 4 chars)
 */
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/**
 * Build message array for LLM
 *
 * Order: system → history (oldest first) → user (P9 — ลำดับคงเดิม)
 * User content is ALWAYS role:"user" — never role:"system" (P9 — กัน injection)
 * History is truncated from oldest to fit context window
 */
export function buildMessages(options: BuildOptions): ChatMessage[] {
  const { systemPrompt, history, userMessage, maxContextTokens, attachmentContent } = options;

  const messages: ChatMessage[] = [];

  // 1. System prompt — always first
  messages.push({ role: "system", content: systemPrompt });

  // 2. User message (+ optional attachment) — always role:"user" (P9)
  let userContent = userMessage;
  if (attachmentContent) {
    userContent = `${userMessage}\n\n---\nAttachment:\n${attachmentContent}`;
  }
  const userMsg: ChatMessage = { role: "user", content: userContent };

  // 3. Fit history into remaining context
  const systemTokens = estimateTokens(systemPrompt);
  const userTokens = estimateTokens(userContent);
  const reservedTokens = systemTokens + userTokens + 500; // reserve for response
  let availableTokens = maxContextTokens - reservedTokens;

  // Add history from newest to oldest, then reverse for correct order
  const fittingHistory: ChatMessage[] = [];
  for (let i = history.length - 1; i >= 0; i--) {
    const msg = history[i];
    const tokens = estimateTokens(msg.content);
    if (availableTokens - tokens < 0) break;
    availableTokens -= tokens;
    fittingHistory.unshift({ role: msg.role, content: msg.content });
  }

  // Assemble: system → history → user
  return [...messages, ...fittingHistory, userMsg];
}
