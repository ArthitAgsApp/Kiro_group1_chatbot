/**
 * C2 — AuthorizationGuard (service layer)
 * requireRole(), requireOwnership(), requireActive()
 */

import { AppError } from "@/lib/errors";

type Role = "ADMIN" | "TECH_LEAD" | "DEVELOPER";

interface SessionUser {
  id: string;
  role: Role;
  isActive: boolean;
}

/**
 * Check if user's role is sufficient
 * ADMIN > TECH_LEAD > DEVELOPER
 */
const ROLE_HIERARCHY: Record<Role, number> = {
  ADMIN: 3,
  TECH_LEAD: 2,
  DEVELOPER: 1,
};

export function requireRole(user: SessionUser, minimumRole: Role): void {
  if (!user.isActive) {
    throw new AppError("FORBIDDEN", "Account is deactivated");
  }
  if (ROLE_HIERARCHY[user.role] < ROLE_HIERARCHY[minimumRole]) {
    throw new AppError("FORBIDDEN", "Insufficient permissions");
  }
}

/**
 * Check if user owns the resource (data isolation — invariant I1)
 * ทุก query ต้อง scope ด้วย userId ไม่ใช่กรองหลังดึง
 */
export function requireOwnership(userId: string, resourceOwnerId: string): void {
  if (userId !== resourceOwnerId) {
    throw new AppError("FORBIDDEN", "Access denied");
  }
}

/**
 * Check if user is active (invariant I5)
 * isActive = false → ปฏิเสธแม้ session ยังไม่หมดอายุ
 */
export function requireActive(user: SessionUser): void {
  if (!user.isActive) {
    throw new AppError("FORBIDDEN", "Account is deactivated");
  }
}
