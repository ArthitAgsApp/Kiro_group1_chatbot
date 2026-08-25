/**
 * C7 — RateLimiter: Global Concurrency Cap
 *
 * Limits the number of concurrent LLM API calls to prevent
 * overwhelming the OpenRouter free tier or local resources.
 */

export class ConcurrencyLimiter {
  private current = 0;
  private maxConcurrent: number;
  private waitQueue: Array<() => void> = [];

  constructor(maxConcurrent: number) {
    this.maxConcurrent = maxConcurrent;
  }

  /**
   * Acquire a slot. Returns a release function.
   * Waits if all slots are taken.
   */
  async acquire(): Promise<() => void> {
    if (this.current < this.maxConcurrent) {
      this.current++;
      return () => this.release();
    }

    // Wait for a slot
    return new Promise<() => void>((resolve) => {
      this.waitQueue.push(() => {
        this.current++;
        resolve(() => this.release());
      });
    });
  }

  /**
   * Try to acquire without waiting.
   * Returns release function or null if no slots available.
   */
  tryAcquire(): (() => void) | null {
    if (this.current < this.maxConcurrent) {
      this.current++;
      return () => this.release();
    }
    return null;
  }

  private release(): void {
    this.current--;
    const next = this.waitQueue.shift();
    if (next) {
      next();
    }
  }

  get activeCount(): number {
    return this.current;
  }

  get waitingCount(): number {
    return this.waitQueue.length;
  }
}
