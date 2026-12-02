import NextAuth, { type NextAuthResult } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import GitHub from "next-auth/providers/github";
import Discord from "next-auth/providers/discord";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@repo/db";
import { compare, hash } from "bcryptjs";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import type { Role, Plan } from "@prisma/client";
import { buildPasswordResetUrl, sendPasswordResetEmail } from "./email";

const signInSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

const signUpSchema = z.object({
  name: z.string().min(2).max(50).optional(),
  email: z.string().email(),
  password: z.string().min(8).max(100),
});

export const { handlers, signIn, signOut, auth }: NextAuthResult = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60,
    updateAge: 24 * 60 * 60,
  },
  cookies: {
    sessionToken: {
      name: "watched.session-token",
      options: {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 30 * 24 * 60 * 60,
      },
    },
    callbackUrl: {
      name: "watched.callback-url",
      options: {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
      },
    },
    csrfToken: {
      name: "watched.csrf-token",
      options: {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
      },
    },
  },
  pages: {
    signIn: "/auth/signin",
    error: "/auth/error",
    newUser: "/onboarding",
  },
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (credentials) => {
        const parsed = signInSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const { email, password } = parsed.data;

        const user = await prisma.user.findUnique({
          where: { email: email.toLowerCase() },
        });

        if (!user || !user.passwordHash) return null;

        const isValid = await compare(password, user.passwordHash);
        if (!isValid) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          role: user.role,
          plan: user.plan,
          emailVerified: user.emailVerified,
        };
      },
    }),
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      authorization: {
        params: {
          scope: "openid email profile",
          access_type: "offline",
          prompt: "consent",
        },
      },
    }),
    GitHub({
      clientId: process.env.GITHUB_CLIENT_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET,
    }),
    Discord({
      clientId: process.env.DISCORD_CLIENT_ID,
      clientSecret: process.env.DISCORD_CLIENT_SECRET,
    }),
  ],
  callbacks: {
    async jwt({ token, user, account, trigger, session }) {
      if (user) {
        token.id = user.id ?? token.id;
        token.role = user.role ?? token.role;
        token.plan = user.plan ?? token.plan;
        token.emailVerified = user.emailVerified ?? token.emailVerified;
      }

      if (account) {
        token.accessToken = account.access_token;
        token.refreshToken = account.refresh_token;
        token.provider = account.provider;
      }

      if (trigger === "update" && session) {
        token.name = session.user.name;
        token.image = session.user.image;
      }

      return token;
    },
    async session({ session, token }) {
      session.user.id = token.id ?? token.sub ?? "";
      session.user.email = token.email ?? "";
      session.user.role = (token.role as Role | undefined) ?? "USER";
      session.user.plan = (token.plan as Plan | undefined) ?? "FREE";
      session.user.emailVerified = token.emailVerified ?? null;
      return session;
    },
    async signIn({ user }) {
      // The Prisma adapter creates OAuth users before this callback runs, so only
      // validate here; user creation is handled by the adapter + createUser event.
      if (!user.email) return false;

      const existing = await prisma.user.findUnique({
        where: { email: user.email.toLowerCase() },
        select: { id: true },
      });

      return existing !== null;
    },
    async redirect({ url, baseUrl }) {
      if (url.startsWith("/")) return `${baseUrl}${url}`;
      if (new URL(url).origin === baseUrl) return url;
      return baseUrl;
    },
  },
  events: {
    async createUser({ user }) {
      if (!user.id) return;

      await prisma.userSettings.upsert({
        where: { userId: user.id },
        update: {},
        create: { userId: user.id },
      });
    },
  },
  experimental: {
    enableWebAuthn: true,
  },
  debug: process.env.NODE_ENV === "development",
  secret: process.env.NEXTAUTH_SECRET,
});

export async function registerUser(data: { name?: string; email: string; password: string }) {
  const parsed = signUpSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error("Invalid registration data");
  }

  const { name, email, password } = parsed.data;

  const existingUser = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
  });

  if (existingUser) {
    throw new Error("Email already registered");
  }

  const passwordHash = await hash(password, 12);

  const user = await prisma.user.create({
    data: {
      email: email.toLowerCase(),
      name: name?.trim() || email.split("@")[0],
      passwordHash,
      role: "USER",
      plan: "FREE",
    },
  });

  await prisma.userSettings.create({
    data: { userId: user.id },
  });

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    plan: user.plan,
  };
}

export async function updatePassword(userId: string, currentPassword: string, newPassword: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.passwordHash) {
    throw new Error("User not found or no password set");
  }

  const isValid = await compare(currentPassword, user.passwordHash);
  if (!isValid) {
    throw new Error("Current password is incorrect");
  }

  const passwordHash = await hash(newPassword, 12);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash },
  });

  return { success: true };
}

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

const resetRequestSchema = z.object({
  email: z.string().email(),
});

const resetPasswordSchema = z.object({
  token: z.string().min(32).max(128),
  password: z.string().min(8).max(100),
});

/**
 * Creates a single-use password reset token and emails the reset link.
 *
 * The response is intentionally identical for unknown and known emails so the
 * endpoint cannot be used to enumerate accounts. Outside production (or when
 * AUTH_EXPOSE_RESET_TOKEN=true) the raw token is also returned so the flow can
 * be tested without an email provider.
 */
export async function requestPasswordReset(email: string): Promise<{ token?: string }> {
  const parsed = resetRequestSchema.safeParse({ email });
  if (!parsed.success) {
    throw new Error("Invalid email address");
  }

  const normalized = parsed.data.email.toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email: normalized },
    select: { id: true, passwordHash: true },
  });

  if (!user || !user.passwordHash) {
    return {};
  }

  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + RESET_TOKEN_TTL_MS);

  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { identifier: normalized } }),
    prisma.verificationToken.create({ data: { identifier: normalized, token, expires } }),
  ]);

  await sendPasswordResetEmail(normalized, buildPasswordResetUrl(token));

  const exposeToken =
    process.env.NODE_ENV !== "production" || process.env.AUTH_EXPOSE_RESET_TOKEN === "true";

  return exposeToken ? { token } : {};
}

/**
 * Consumes a password reset token and replaces the account password.
 * Tokens are single use and expire after one hour.
 */
export async function resetPassword(token: string, newPassword: string) {
  const parsed = resetPasswordSchema.safeParse({ token, password: newPassword });
  if (!parsed.success) {
    throw new Error("Invalid reset request");
  }

  const record = await prisma.verificationToken.findUnique({
    where: { token: parsed.data.token },
  });

  if (!record || record.expires.getTime() <= Date.now()) {
    if (record) {
      await prisma.verificationToken.deleteMany({ where: { token: record.token } });
    }
    throw new Error("Reset link is invalid or has expired");
  }

  const user = await prisma.user.findUnique({
    where: { email: record.identifier },
    select: { id: true },
  });

  if (!user) {
    await prisma.verificationToken.deleteMany({ where: { token: record.token } });
    throw new Error("Reset link is invalid or has expired");
  }

  const passwordHash = await hash(parsed.data.password, 12);

  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
    prisma.verificationToken.deleteMany({ where: { identifier: record.identifier } }),
  ]);

  return { success: true };
}
