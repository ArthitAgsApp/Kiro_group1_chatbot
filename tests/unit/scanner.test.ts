/**
 * Unit test — C8 SensitiveDataScanner
 * ตัวอย่าง test structure พร้อมเพิ่ม case เพิ่มเติม
 */

import { describe, it, expect } from "vitest";
import { scanText, containsSensitiveData } from "@/lib/services/sensitive-data/scanner";

describe("SensitiveDataScanner", () => {
  describe("P1: คืนเฉพาะ category ห้ามคืนค่าที่ match", () => {
    it("should return categories but not the actual secret value", () => {
      const result = scanText("my key is sk-or-v1-abcdefghijklmnopqrstuvwxyz1234567890abcde");
      expect(result.detected).toBe(true);
      expect(result.categories).toContain("api_key");
      // P1: result object must NOT contain the actual key value
      const serialized = JSON.stringify(result);
      expect(serialized).not.toContain("sk-or-v1-");
    });
  });

  describe("P2: ตรวจจับได้เสมอเมื่อฝัง secret pattern", () => {
    it("should detect OpenRouter key embedded in any text", () => {
      const text = "Here is some text sk-or-v1-abcdefghijklmnopqrstuvwxyz1234567890abcde and more";
      expect(containsSensitiveData(text)).toBe(true);
    });

    it("should detect GitHub PAT", () => {
      expect(containsSensitiveData("token: ghp_abcdefghijklmnopqrstuvwxyz12")).toBe(true);
    });
  });

  describe("P3: Thai national ID checksum", () => {
    it("should detect valid Thai ID (checksum correct)", () => {
      // Valid Thai ID: 1-1005-99523-83-0 → 1100599523830 (checksum 0)
      const result = scanText("ID: 1100599523830");
      expect(result.detected).toBe(true);
      expect(result.categories).toContain("pii");
    });

    it("should NOT detect invalid checksum", () => {
      const result = scanText("ID: 1100599523831"); // wrong check digit
      expect(result.categories).not.toContain("pii");
    });
  });

  describe("P4: deterministic", () => {
    it("should return same result for same input", () => {
      const text = "test with email user@example.com";
      const r1 = scanText(text);
      const r2 = scanText(text);
      expect(r1).toEqual(r2);
    });
  });

  describe("false positives", () => {
    it("should not flag normal code", () => {
      const code = "const x = 42; function hello() { return 'world'; }";
      expect(containsSensitiveData(code)).toBe(false);
    });
  });
});
