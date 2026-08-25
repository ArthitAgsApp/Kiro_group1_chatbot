/**
 * Unit test — C7 RateLimiter TokenBucket
 */

import { describe, it, expect, vi } from "vitest";
import { TokenBucket } from "@/lib/services/rate-limit/token-bucket";

describe("TokenBucket (P7: ไม่อนุญาตเกินโควตา)", () => {
  it("should allow requests within limit", () => {
    const bucket = new TokenBucket(5, 60_000);
    for (let i = 0; i < 5; i++) {
      expect(bucket.consume("user1").allowed).toBe(true);
    }
  });

  it("should reject requests over limit (P7)", () => {
    const bucket = new TokenBucket(3, 60_000);
    bucket.consume("user1");
    bucket.consume("user1");
    bucket.consume("user1");
    const result = bucket.consume("user1");
    expect(result.allowed).toBe(false);
    expect(result.retryAfterMs).toBeDefined();
  });

  it("should track users independently", () => {
    const bucket = new TokenBucket(1, 60_000);
    expect(bucket.consume("user1").allowed).toBe(true);
    expect(bucket.consume("user2").allowed).toBe(true);
    expect(bucket.consume("user1").allowed).toBe(false);
  });
});
