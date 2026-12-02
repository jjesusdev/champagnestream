// language: TypeScript, file: watched-clone/packages/auth/src/middleware.ts
import { NextResponse } from "next/server";
import { auth } from "./auth";
import { prisma } from "@repo/db/client";
import { logger } from "@/lib/logger";

// Middleware to protect routes requiring authentication
export async function authMiddleware(request: NextRequest) {
  const session = await auth();
  const { pathname } = request.nextUrl;

  // Public routes
  const publicRoutes = ["/login", "/register", "/api/auth/signin", "/api/auth/callback"];
  if (publicRoutes.some(route => pathname.startsWith(route))) {
    return NextResponse.next();
  }
  
  // API endpoints that need auth check (excluding public/rate-limit checks if they exist)
  const protectedApiRoutes = pathname.startsWith("/api/parties") || pathname.startsWith("/api/user");
  
  if (protectedApiRoutes && !session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Apply authentication guard for UI-facing routes if not public
  if (!protectedApiRoutes && !pathname.startsWith("/home") && !pathname.startsWith("/movies")) {
      if (!session?.user?.id) {
          return NextResponse.redirect(new URL("/auth/signin", request.url));
      }
  }
  
  return NextResponse.next();
}