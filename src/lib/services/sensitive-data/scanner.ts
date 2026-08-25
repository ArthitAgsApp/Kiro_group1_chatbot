/**
 * C8 — SensitiveDataScanner
 *
 * Properties:
 * - P1: คืนเฉพาะ category ห้ามคืนค่าที่ match (กัน secret รั่วทาง return value)
 * - P2: ตรวจจับได้เสมอเมื่อฝัง secret pattern ลงในข้อความใด ๆ
 * - P3: Thai national ID ตรวจพบเฉพาะเลขที่ checksum ถูก
 * - P4: deterministic ไม่ขึ้นกับความยาว input
 */

import { PATTERNS, type ScanPattern } from "./patterns";

export interface ScanResult {
  detected: boolean;
  categories: string[];
  /** จำนวนที่ตรวจพบ (ไม่รวมค่า — P1) */
  matchCount: number;
}

/**
 * Scan text for sensitive data patterns
 *
 * @returns ScanResult — categories ที่ตรวจพบ (ไม่มีค่า match — P1)
 * deterministic: input เดียวกันได้ผลเดียวกันเสมอ (P4)
 */
export function scanText(text: string): ScanResult {
  const detectedCategories = new Set<string>();
  let matchCount = 0;

  for (const pattern of PATTERNS) {
    // Reset regex lastIndex (global flag)
    pattern.regex.lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = pattern.regex.exec(text)) !== null) {
      const value = match[0];

      // Apply additional validation if exists (e.g., Thai ID checksum — P3)
      if (pattern.validate && !pattern.validate(value)) {
        continue;
      }

      detectedCategories.add(pattern.category);
      matchCount++;
    }
  }

  return {
    detected: detectedCategories.size > 0,
    categories: Array.from(detectedCategories),
    matchCount,
  };
}

/**
 * Quick check — does text contain any sensitive data?
 * Lighter than full scan when you only need boolean
 */
export function containsSensitiveData(text: string): boolean {
  for (const pattern of PATTERNS) {
    pattern.regex.lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = pattern.regex.exec(text)) !== null) {
      if (pattern.validate && !pattern.validate(match[0])) {
        continue;
      }
      return true;
    }
  }
  return false;
}
