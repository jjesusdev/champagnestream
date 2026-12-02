"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [devToken, setDevToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    const response = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email }),
    });

    const data = (await response.json().catch(() => ({}))) as { error?: string; token?: string };
    setLoading(false);

    if (!response.ok) {
      setError(data.error ?? "Could not start password reset.");
      return;
    }

    setSent(true);
    setDevToken(data.token ?? null);
  }

  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 px-4 py-16">
      <header className="space-y-2 text-center">
        <h1 className="font-display text-3xl font-bold text-white">Reset password</h1>
        <p className="text-sm text-white/60">
          Enter your email and we will send you a link to choose a new password.
        </p>
      </header>

      {sent ? (
        <div className="space-y-4 rounded-lg border border-watched-border bg-watched-card p-4 text-sm text-white/70">
          <p>
            If an account exists for <span className="text-white">{email}</span>, a reset link is on
            its way.
          </p>
          {devToken ? (
            <p className="space-y-2">
              <span className="block text-xs uppercase tracking-wide text-white/40">
                Development reset link
              </span>
              <Link
                href={`/auth/reset-password?token=${devToken}`}
                className="break-all text-watched-red hover:underline"
              >
                /auth/reset-password?token={devToken}
              </Link>
            </p>
          ) : null}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="email" className="text-sm text-white/70">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full rounded-lg border border-watched-border bg-watched-card px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-watched-red"
            />
          </div>

          {error ? <p className="text-sm text-watched-red">{error}</p> : null}

          <Button type="submit" variant="watched" className="w-full" loading={loading}>
            Send reset link
          </Button>
        </form>
      )}

      <p className="text-center text-sm text-white/60">
        <Link href="/auth/signin" className="text-watched-red hover:underline">
          Back to sign in
        </Link>
      </p>
    </main>
  );
}
