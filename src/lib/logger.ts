/**
 * Logger — pino with redact + requestId
 * ห้าม log: prompt/response content, API key, session token, PII
 */

import pino from "pino";

const logger = pino({
  level: process.env.LOG_LEVEL || "info",
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "*.password",
      "*.secret",
      "*.token",
      "*.sessionToken",
      "*.access_token",
      "*.refresh_token",
      "*.OPENROUTER_API_KEY",
      "*.GITHUB_SECRET",
      "*.NEXTAUTH_SECRET",
      "*.content", // message content — ห้าม log (PDPA + I9)
      "*.prompt",
    ],
    censor: "[REDACTED]",
  },
  formatters: {
    level(label) {
      return { level: label };
    },
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});

/**
 * Create a child logger with requestId for correlation
 */
export function createRequestLogger(requestId: string) {
  return logger.child({ requestId });
}

export { logger };
