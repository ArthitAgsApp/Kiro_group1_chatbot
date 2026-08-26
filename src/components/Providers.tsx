"use client";

import { SessionProvider } from "next-auth/react";
import type { ReactNode } from "react";

/**
 * Client-side providers wrapper
 *
 * SessionProvider ต้องอยู่ใน client component — root layout เป็น server component
 * จึง wrap ผ่านตัวนี้แทน เพื่อให้ useSession() ใช้ได้ทั้งแอป
 */
function Providers({ children }: { children: ReactNode }) {
  return <SessionProvider>{children}</SessionProvider>;
}

export { Providers };
