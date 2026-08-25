/**
 * C7 — RateLimiter: unified export
 */

import { TokenBucket } from "./token-bucket";
import { ConcurrencyLimiter } from "./concurrency";

// Defaults from env (actual values read at runtime via getEnv)
const DEFAULT_RATE_LIMIT = 20;
const DEFAULT_WINDOW_MS = 300_000; // 5 min
const DEFAULT_MAX_CONCURRENT = 5;

// Singleton instances (in-memory — resets on restart)
let tokenBucket: TokenBucket | null = null;
let concurrencyLimiter: ConcurrencyLimiter | null = null;

export function getTokenBucket(): TokenBucket {
  if (!tokenBucket) {
    const maxTokens = parseInt(process.env.RATE_LIMIT_PER_USER || String(DEFAULT_RATE_LIMIT));
    const windowMs = parseInt(process.env.RATE_LIMIT_WINDOW_MS || String(DEFAULT_WINDOW_MS));
    tokenBucket = new TokenBucket(maxTokens, windowMs);
  }
  return tokenBucket;
}

export function getConcurrencyLimiter(): ConcurrencyLimiter {
  if (!concurrencyLimiter) {
    const max = parseInt(process.env.MAX_CONCURRENT_LLM_CALLS || String(DEFAULT_MAX_CONCURRENT));
    concurrencyLimiter = new ConcurrencyLimiter(max);
  }
  return concurrencyLimiter;
}

export { TokenBucket } from "./token-bucket";
export { ConcurrencyLimiter } from "./concurrency";
