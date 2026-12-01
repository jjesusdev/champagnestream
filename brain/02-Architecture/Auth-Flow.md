---
type: architecture
status: active
updated: 2026-12-01
tags: [architecture, auth, nextauth]
---

# Auth flow

`packages/auth/src/config.ts` is the only place authentication is configured. `apps/web` mounts the handlers and calls `auth()`.

## Shape

- NextAuth **v5 beta.25** with the Prisma adapter.
- **JWT strategy**, not database sessions. The `Session` model exists (adapter compatibility) but is not the active path.
- Custom cookie name: `watched.session-token`.
- Cookie is HttpOnly, `sameSite: lax`, `secure` in production, 30-day max age.

## Credentials path (proven end-to-end)

```
POST /api/auth/register
  → zod validate {name?, email, password ≥ 8}
  → registerUser({ email, password, name? })
      → bcrypt.hash(password, 12)
      → prisma.user.create({ passwordHash, emailVerified: new Date() })
      → prisma.userSettings.create({ defaults })
  → 201 { user: { id, email, name, role, plan } }
  → 409 if email exists
```

```
signIn("credentials", { email, password, redirect: false })
  → authorize() → prisma.user.findUnique({ email })
  → bcrypt.compare
  → returns { id, email, name, image, role, plan }
  → jwt() callback copies id/role/plan/emailVerified into the token
  → session() callback projects them onto session.user
```

Verified results: register `201`, login `302` with `watched.session-token`, `/api/auth/session` returns `{id, role, plan, emailVerified}`, `/profile` renders the authenticated user, wrong password lands on `?error=CredentialsSignin`, duplicate email returns `409`.

## OAuth path (configured, unexercised)

Google, GitHub, Discord conditionally registered only when both `CLIENT_ID` and `CLIENT_SECRET` exist. In `signIn`, OAuth users never create a duplicate `User` — the adapter links the `Account` row to the existing user by email. An early version created a second user on every OAuth login; that bug is fixed and worth not reintroducing.

## Type augmentation

`packages/auth/src/types.ts` merges into `next-auth`:

```ts
declare module "next-auth" {
  interface Session { user: { id: string; role: Role; plan: Plan; ... } }
}
```

`Session.user` fields are **required** by the augmentation while JWT fields are optional — the token is built incrementally, the session must be complete once assembled. Breaking this asymmetry reintroduces `possibly undefined` across every guarded page.

## Guards

Server Components call `await auth()` and `redirect("/auth/signin")` on null. There is no middleware yet; route protection is per-page. When middleware arrives in Sprint 4, keep the per-page guard — middleware is a fast path, not a substitute.

## Env required

`NEXTAUTH_SECRET` (≥ 32 chars), `NEXTAUTH_URL`, `DATABASE_URL`. Missing secret in production throws `Configuration` and lands on `/auth/error`.

See [[ADR-0003-nextauth-v5-jwt]].
