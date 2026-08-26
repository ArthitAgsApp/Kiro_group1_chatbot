/**
 * C5 — ModelRouter: Task Classifier (7 task types)
 *
 * Adapted from workshopNo2 — enhanced from 2 types to 7 types
 * รองรับ keyword ภาษาไทย
 *
 * Property P8: total function — ไม่ throw กับ input ใด ๆ
 */

export type TaskType =
  | "code_generation"
  | "code_review"
  | "general_qa"
  | "unit_test_generation"
  | "refactor"
  | "architecture_design"
  | "quick_completion";

// Labels for display
export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  code_generation: "Code Generation",
  code_review: "Code Review",
  general_qa: "General Q&A",
  unit_test_generation: "Test Generation",
  refactor: "Refactor",
  architecture_design: "Architecture",
  quick_completion: "Quick Completion",
};

// Ordered most-specific -> least-specific. First matching group wins.
const KEYWORD_RULES: Array<[TaskType, string[]]> = [
  [
    "unit_test_generation",
    [
      "unit test", "unittest", "write test", "generate test", "test case",
      "pytest", "jest", "vitest", "เขียนเทสต์", "เทสต์", "ยูนิตเทส",
      "testing", "spec file", "test suite",
    ],
  ],
  [
    "code_review",
    [
      "review this", "code review", "review my", "find bug", "bug in",
      "what's wrong", "รีวิวโค้ด", "ตรวจโค้ด", "หาบั๊ก", "fix this",
      "what is the issue", "ดูโค้ด", "ช่วยดู",
    ],
  ],
  [
    "refactor",
    [
      "refactor", "clean up", "improve this code", "optimize this code",
      "rename", "restructure", "รีแฟคเตอร์", "ปรับโครงสร้าง",
      "simplify", "reduce complexity", "make it cleaner",
    ],
  ],
  [
    "architecture_design",
    [
      "architecture", "design a system", "system design", "high-level design",
      "diagram", "microservice", "scalab", "ออกแบบระบบ", "สถาปัตยกรรม",
      "infrastructure", "deploy pattern", "event-driven", "domain-driven",
    ],
  ],
  [
    "quick_completion",
    [
      "complete this", "autocomplete", "finish this line", "one-liner",
      "เติมโค้ด", "fill in", "what comes next",
    ],
  ],
  [
    "code_generation",
    [
      "generate code", "write a function", "write code", "implement",
      "create a class", "write a script", "code for", "เขียนโค้ด",
      "เขียนฟังก์ชัน", "สร้างฟังก์ชัน", "how to implement",
      "create a", "build a", "make a function",
    ],
  ],
];

/**
 * Classify user message into a task type.
 * Total function — always returns a valid type, never throws (P8)
 */
export function classifyQuestion(message: string): TaskType {
  // Guard: empty or non-string input → general_qa
  if (!message || typeof message !== "string") {
    return "general_qa";
  }

  const lower = message.toLowerCase();

  // Keyword matching (ordered by specificity)
  for (const [taskType, keywords] of KEYWORD_RULES) {
    for (const kw of keywords) {
      if (lower.includes(kw)) {
        return taskType;
      }
    }
  }

  // Heuristic: presence of code fences or common code tokens → code_generation
  if (/```|def |class |function |=>|import |from .+ import/.test(lower)) {
    return "code_generation";
  }

  return "general_qa";
}

/**
 * Map task type to preferred model category
 */
export function taskTypeToCategory(taskType: TaskType): string {
  switch (taskType) {
    case "code_generation":
    case "code_review":
    case "unit_test_generation":
    case "refactor":
    case "quick_completion":
      return "code";
    case "architecture_design":
    case "general_qa":
    default:
      return "general";
  }
}
