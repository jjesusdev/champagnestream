// language: TypeScript, file: watched-clone/packages/auth/src/auth.ts
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import GitHub from "next-auth/providers/github";
import Discord from "next-auth/providers/discord";
import { AuthConfig, requiredEnvVars } from "./types/auth.d";
import { prisma } from "@repo/db/client";
import { logger } from "@/lib/logger";

// ... (código anterior)

// --- Password Reset Token Logic ---
export async function generateVerificationToken(userId: string): Promise<{ token: string, identifier: string }> {
    const token = crypto.randomUUID(); // Assuming 'crypto' is available in the runtime environment
    const identifier = userId;
    
    await prisma.verificationToken.create({
        data: {
            identifier: identifier,
            token: token,
            expires: new Date(Date.now() + 3600000), // 1 hour TTL
        }
    });
    return { token, identifier };
}

// ... (código posterior)
  providers: {
    google: Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      authorizationUrl: process.env.GOOGLE_AUTH_URL!,
      tokenUrl: process.env.GOOGLE_TOKEN_URL!,
      redirectUri: process.env.AUTH_URL!,
    }),
    github: GitHub({
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      authorizationUrl: process.env.GITHUB_AUTH_URL!,
      tokenUrl: process.env.GITHUB_TOKEN_URL!,
      redirectUri: process.env.AUTH_URL!,
    }),
    discord: Discord({
      clientId: process.env.DISCORD_CLIENT_ID!,
      clientSecret: process.env.DISCORD_CLIENT_SECRET!,
      authorizationUrl: process.env.DISCORD_AUTH_URL!,
      tokenUrl: process.env.DISCORD_TOKEN_URL!,
      redirectUri: process.env.AUTH_URL!,
    }),
  },
  secret: process.env.AUTH_SECRET!,
  session: {
    strategy: "database", // Use database strategy as per Sprint 5 hardening
  },
  pages: {
    signIn: "/auth/signin",
  }
};

export const { handlers, auth, signIn, signOut } = NextAuth(config);