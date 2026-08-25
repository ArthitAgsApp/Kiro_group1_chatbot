/**
 * Unit test — C5 ModelRouter Classifier
 */

import { describe, it, expect } from "vitest";
import { classifyQuestion } from "@/lib/services/model-router/classifier";

describe("Classifier (P8: total function)", () => {
  it("should classify code questions as 'code'", () => {
    expect(classifyQuestion("How to implement a function in TypeScript?")).toBe("code");
    expect(classifyQuestion("Fix this error: TypeError undefined")).toBe("code");
    expect(classifyQuestion("Write a React component")).toBe("code");
  });

  it("should classify general questions as 'general'", () => {
    expect(classifyQuestion("What is the weather today?")).toBe("general");
    expect(classifyQuestion("Tell me about AI")).toBe("general");
  });

  it("should handle empty input without throwing (P8)", () => {
    expect(classifyQuestion("")).toBe("general");
    expect(classifyQuestion(null as any)).toBe("general");
    expect(classifyQuestion(undefined as any)).toBe("general");
  });

  it("should handle very long input without throwing (P8)", () => {
    const long = "a".repeat(100_000);
    expect(() => classifyQuestion(long)).not.toThrow();
  });
});
