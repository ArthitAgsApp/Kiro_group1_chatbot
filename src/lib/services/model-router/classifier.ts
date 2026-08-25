/**
 * C5 — ModelRouter: Classifier
 *
 * Property P8: total function — ไม่ throw กับ input ใด ๆ
 * จำแนกประเภทคำถาม: code / general
 */

export type QuestionCategory = "code" | "general";

/**
 * Classify user message into a category
 * Total function — always returns a valid category, never throws (P8)
 */
export function classifyQuestion(message: string): QuestionCategory {
  // Guard: empty or non-string input → general
  if (!message || typeof message !== "string") {
    return "general";
  }

  const lower = message.toLowerCase();

  // Code indicators
  const codePatterns = [
    // Code keywords
    /\b(function|class|interface|type|const|let|var|import|export|async|await|return)\b/,
    // Code-related questions
    /\b(implement|refactor|debug|compile|build|deploy|docker|kubernetes|k8s)\b/,
    // File extensions
    /\.(ts|tsx|js|jsx|py|java|go|rs|rb|php|css|html|sql|yaml|yml|json|xml)\b/,
    // Code blocks (user pasting code)
    /```[\s\S]*```/,
    // Programming concepts
    /\b(algorithm|data structure|api|endpoint|database|query|regex|pattern)\b/,
    // Error messages
    /\b(error|exception|stack ?trace|undefined|null|nan|type ?error|syntax ?error)\b/,
    // Language names
    /\b(typescript|javascript|python|java|golang|rust|ruby|php|c\+\+|csharp|kotlin|swift)\b/,
    // Dev tools
    /\b(git|npm|yarn|pip|cargo|gradle|maven|webpack|vite|prisma|nextjs|react|vue|angular)\b/,
  ];

  for (const pattern of codePatterns) {
    if (pattern.test(lower)) {
      return "code";
    }
  }

  return "general";
}
