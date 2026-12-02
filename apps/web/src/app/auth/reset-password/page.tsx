"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    const response = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token, password }),
    });

    const data = (await response.json().catch(() => ({}))) as { error?: string };
    setLoading(false);

    if (!response.ok) {
      setError(data.error ?? "Could not reset password.");
      return;
    }

    router.push("/auth/signin?reset=1");
    router.refresh();
  }

  if (!token) {
    return (
      <div className="space-y-4 text-center">
        <p className="text-sm text-white/70">This reset link is missing its token.</p>
        <Link href="/auth/forgot-password" className="text-sm text-watched-red hover:underline">
          Request a new link
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <label htmlFor="password" className="text-sm text-white/70">
          New password
        </label>
        <input
          id="password"
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="w-full rounded-lg border border-watched-border bg-watched-card px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-watched-red"
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="confirm" className="text-sm text-white/70">
          Confirm new password
        </label>
        <input
          id="confirm"
          type="password"
          required
          minLength={8}
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          className="w-full rounded-lg border border-watched-border bg-watched-card px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-watched-red"
        />
      </div>

      {error ? <p className="text-sm text-watched-red">{error}</p> : null}

      <Button type="submit" variant="watched" className="w-full" loading={loading}>
        Set new password
      </Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 px-4 py-16">
      <header className="space-y-2 text-center">
        <h1 className="font-display text-3xl font-bold text-white">Choose a new password</h1>
        <p className="text-sm text-white/60">Reset links expire one hour after they are created.</p>
      </header>

      <Suspense fallback={<p className="text-center text-sm text-white/60">Loading…</p>}>
        <ResetPasswordForm />
      </Suspense>

      <p className="text-center text-sm text-white/60">
        <Link href="/auth/signin" className="text-watched-red hover:underline">
          Back to sign in
        </Link>
      </p>
    </main>
  );
}
