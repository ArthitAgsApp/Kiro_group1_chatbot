/**
 * Typed errors + HTTP mapping
 * Response ที่ส่งออกต้องไม่มีรายละเอียดภายใน (stack trace, SQL, ชื่อไฟล์)
 */

export type ErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "RATE_LIMITED"
  | "CONTENT_BLOCKED"
  | "UPSTREAM_ERROR"
  | "INTERNAL_ERROR"
  | "CONFLICT";

const HTTP_STATUS_MAP: Record<ErrorCode, number> = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION_ERROR: 422,
  RATE_LIMITED: 429,
  CONTENT_BLOCKED: 422,
  UPSTREAM_ERROR: 502,
  INTERNAL_ERROR: 500,
  CONFLICT: 409,
};

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly details?: Record<string, unknown>;

  constructor(code: ErrorCode, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.statusCode = HTTP_STATUS_MAP[code];
    this.details = details;
  }

  /**
   * Safe JSON representation for HTTP response
   * ไม่มี stack trace, ไม่มี internal path
   */
  toResponse() {
    return {
      error: {
        code: this.code,
        message: this.message,
        ...(this.details && { details: this.details }),
      },
    };
  }
}

/**
 * Convert unknown error to AppError
 * ถ้าไม่ใช่ AppError → ห่อเป็น INTERNAL_ERROR โดยไม่เปิดเผย message จริง
 */
export function normalizeError(err: unknown): AppError {
  if (err instanceof AppError) return err;

  // ห้ามส่ง message จริงออกไป — อาจมี SQL, path, secret
  return new AppError("INTERNAL_ERROR", "An unexpected error occurred");
}

/**
 * Create a NextResponse JSON error
 */
export function errorResponse(err: AppError): Response {
  return Response.json(err.toResponse(), { status: err.statusCode });
}
