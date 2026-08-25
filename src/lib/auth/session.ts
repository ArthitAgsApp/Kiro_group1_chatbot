/**
 * Auth session helper — get current user from request context
 * Used by server components and route handlers
 */
import { getServerSession } from "next-auth";
import { authOptions } from "./options";
import { AppError } from "@/lib/errors";

export interface SessionUser {
  id: string;
  email: string;
  name?: string;
  image?: string;
  role: "ADMIN" | "TECH_LEAD" | "DEVELOPER";
  isActive: boolean;
}

/**
 * Get session — returns null if not authenticated
 */
export async function getSession() {
  return getServerSession(authOptions);
}

/**
 * Get session user or throw 401
 */
export async function requireSession(): Promise<SessionUser> {
  const session = await getSession();
  if (!session?.user) {
    throw new AppError("UNAUTHORIZED", "Authentication required");
  }
  return session.user as SessionUser;
}
