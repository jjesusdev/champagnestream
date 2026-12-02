"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Script from "next/script";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function readTurnstileToken(): string | undefined {
    const input = document.querySelector<HTMLInputElement>('input[name="cf-turnstile-response"]');
    return input?.value || undefined;
  }

  function resetTurnstile() {
    const turnstile = (window as unknown as { turnstile?: { reset: () => void } }).turnstile;
    turnstile?.reset();
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: name || undefined,
        email,
        password,
        turnstileToken: readTurnstileToken(),
      }),
    });

    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      setLoading(false);
      setError(data.error ?? "Registration failed.");
      resetTurnstile();
      return;
    }

    const result = await signIn("credentials", { email, password, redirect: false });
    setLoading(false);

    if (!result || result.error) {
      setError("Account created, but sign-in failed. Try signing in manually.");
      return;
    }

    router.push("/home");
    router.refresh();
  }

  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 px-4 py-16">
      {TURNSTILE_SITE_KEY ? (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js"
          strategy="afterInteractive"
        />
      ) : null}

      <header className="space-y-2 text-center">
        <h1 className="font-display text-3xl font-bold text-white">Create account</h1>
        <p className="text-sm text-white/60">Free forever. No card, no ads.</p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <label htmlFor="name" className="text-sm text-white/70">
            Name
          </label>
          <input
            id="name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="w-full rounded-lg border border-watched-border bg-watched-card px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-watched-red"
          />
        </div>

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

        <div className="space-y-2">
          <label htmlFor="password" className="text-sm text-white/70">
            Password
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
          <p className="text-xs text-white/40">At least 8 characters.</p>
        </div>

        {TURNSTILE_SITE_KEY ? (
          <div
            className="cf-turnstile flex justify-center"
            data-sitekey={TURNSTILE_SITE_KEY}
            data-theme="dark"
          />
        ) : null}

        {error ? <p className="text-sm text-watched-red">{error}</p> : null}

        <Button type="submit" variant="watched" className="w-full" loading={loading}>
          Create account
        </Button>
      </form>

      <p className="text-center text-sm text-white/60">
        Already registered?{" "}
        <Link href="/auth/signin" className="text-watched-red hover:underline">
          Sign in
        </Link>
      </p>
    </main>
  );
}
