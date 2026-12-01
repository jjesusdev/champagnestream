import "next-auth";
import "next-auth/jwt";
import type { Role, Plan, DebridType } from "@prisma/client";

declare module "next-auth" {
  interface User {
    role?: Role;
    plan?: Plan;
    emailVerified?: Date | null;
  }

  interface Session {
    user: {
      id: string;
      email: string;
      name?: string | null;
      image?: string | null;
      role: Role;
      plan: Plan;
      emailVerified: Date | null;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    role?: Role;
    plan?: Plan;
    emailVerified?: Date | null;
  }
}

export interface DebridAccountInfo {
  id: string;
  type: DebridType;
  username?: string | null;
  email?: string | null;
  expiresAt?: Date | null;
  isActive: boolean;
}

export interface ExtendedSession {
  user: {
    id: string;
    email: string;
    name?: string | null;
    image?: string | null;
    role: Role;
    plan: Plan;
    debridAccounts: DebridAccountInfo[];
  };
  expires: string;
}
