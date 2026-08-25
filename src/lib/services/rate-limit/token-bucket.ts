/**
 * C7 — RateLimiter: Token Bucket (per-user, in-memory)
 *
 * Property P7: ไม่อนุญาตเกินโควตาในหน้าต่างเวลา
 *
 * Limitation: in-memory → state หายเมื่อ restart, ไม่ shared ข้าม instance
 * ยอมรับได้เพราะ single instance (D3-11, D3-16)
 */

interface Bucket {
  tokens: number;
  lastRefill: number;
}

export class TokenBucket {
  private buckets = new Map<string, Bucket>();
  private maxTokens: number;
  private windowMs: number;

  constructor(maxTokens: number, windowMs: number) {
    this.maxTokens = maxTokens;
    this.windowMs = windowMs;
  }

  /**
   * Try to consume a token for the given userId
   * @returns { allowed: boolean, retryAfterMs?: number }
   */
  consume(userId: string): { allowed: boolean; retryAfterMs?: number } {
    const now = Date.now();
    let bucket = this.buckets.get(userId);

    if (!bucket) {
      bucket = { tokens: this.maxTokens, lastRefill: now };
      this.buckets.set(userId, bucket);
    }

    // Refill tokens based on elapsed time
    const elapsed = now - bucket.lastRefill;
    if (elapsed >= this.windowMs) {
      // Full refill — window has passed
      bucket.tokens = this.maxTokens;
      bucket.lastRefill = now;
    } else {
      // Partial refill proportional to elapsed time
      const refill = Math.floor((elapsed / this.windowMs) * this.maxTokens);
      if (refill > 0) {
        bucket.tokens = Math.min(this.maxTokens, bucket.tokens + refill);
        bucket.lastRefill = now;
      }
    }

    if (bucket.tokens > 0) {
      bucket.tokens--;
      return { allowed: true };
    }

    // Calculate retry-after
    const retryAfterMs = this.windowMs - elapsed;
    return { allowed: false, retryAfterMs };
  }

  /**
   * Get remaining tokens for a user (useful for headers)
   */
  remaining(userId: string): number {
    const bucket = this.buckets.get(userId);
    if (!bucket) return this.maxTokens;
    return bucket.tokens;
  }

  /**
   * Cleanup old entries (call periodically)
   */
  cleanup(): void {
    const now = Date.now();
    for (const [key, bucket] of this.buckets) {
      if (now - bucket.lastRefill > this.windowMs * 2) {
        this.buckets.delete(key);
      }
    }
  }
}
