/**
 * C1 — AuthGateway: NextAuth options (production shape)
 * Extracted from route handler for reuse in getServerSession
 */

import type { NextAuthOptions } from "next-auth";
import GithubProvider from "next-auth/providers/github";
import { PrismaAdapter } from "@next-auth/prisma-adapter";
import { db } from "@/lib/db";

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(db),
  providers: [
    GithubProvider({
      clientId: process.env.GITHUB_ID!,
      clientSecret: process.env.GITHUB_SECRET!,
    }),
  ],
  session: {
    strategy: "database",
  },
  pages: {
    signIn: "/login",
  },
  callbacks: {
    async session({ session, user }) {
      if (session.user) {
        (session.user as any).id = user.id;
        (session.user as any).role = (user as any).role;
        (session.user as any).isActive = (user as any).isActive;
      }
      return session;
    },
    async signIn({ user }) {
      // Check if user is active (invariant I5)
      const dbUser = await db.user.findUnique({
        where: { id: user.id },
        select: { isActive: true },
      });
      // New users are allowed (dbUser won't exist yet on first sign-in)
      if (dbUser && !dbUser.isActive) {
        return false;
      }
      return true;
    },
  },
};
