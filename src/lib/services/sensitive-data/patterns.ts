/**
 * C8 — SensitiveDataScanner: Pattern definitions
 *
 * แต่ละ pattern มี:
 * - id: ใช้อ้างอิงใน response
 * - category: กลุ่มของข้อมูล (กัน return ค่าจริงออก — P1)
 * - regex: pattern ที่ใช้ตรวจ
 * - validate?: function สำหรับ pattern ที่ต้อง verify เพิ่ม (เช่น Thai ID checksum)
 */

export interface ScanPattern {
  id: string;
  category: string;
  regex: RegExp;
  validate?: (match: string) => boolean;
}

/**
 * Validate Thai National ID checksum (P3)
 * 13 หลัก: d1 d2 ... d12 + checksum d13
 * checksum = (11 - (sum(d_i * (14-i)) for i in 1..12) % 11) % 10
 */
function validateThaiId(raw: string): boolean {
  const digits = raw.replace(/\D/g, "");
  if (digits.length !== 13) return false;

  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += parseInt(digits[i]) * (13 - i);
  }
  const checkDigit = (11 - (sum % 11)) % 10;
  return checkDigit === parseInt(digits[12]);
}

export const PATTERNS: ScanPattern[] = [
  // OpenRouter API key
  {
    id: "openrouter-key",
    category: "api_key",
    regex: /sk-or-v1-[A-Za-z0-9]{40,}/g,
  },
  // GitHub tokens
  {
    id: "github-pat",
    category: "api_key",
    regex: /(?:ghp_|github_pat_)[A-Za-z0-9_]{20,}/g,
  },
  // Generic API keys / secrets (high entropy base64-like)
  {
    id: "generic-secret",
    category: "api_key",
    regex: /(?:api[_-]?key|secret|token|password)\s*[=:]\s*["']?([A-Za-z0-9+/=]{32,})["']?/gi,
  },
  // Credit card (Luhn not implemented — just pattern match)
  {
    id: "credit-card",
    category: "financial",
    regex: /\b(?:4[0-9]{12}(?:[0-9]{3})?|5[1-5][0-9]{14}|3[47][0-9]{13})\b/g,
  },
  // Thai National ID (13 digits, checksum validated — P3)
  {
    id: "thai-national-id",
    category: "pii",
    regex: /\b[1-8]\d{12}\b/g,
    validate: validateThaiId,
  },
  // Email addresses
  {
    id: "email",
    category: "pii",
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
  },
  // Thai phone numbers
  {
    id: "thai-phone",
    category: "pii",
    regex: /\b0[689]\d{8}\b/g,
  },
  // PostgreSQL connection string with password
  {
    id: "postgres-uri",
    category: "credential",
    regex: /postgresql:\/\/[^:]+:[^@]{4,}@[^\s"']+/gi,
  },
];
