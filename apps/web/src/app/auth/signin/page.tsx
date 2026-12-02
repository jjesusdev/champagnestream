"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";

export default function SignInPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    const result = await signIn("credentials", { email, password, redirect: false });
    setLoading(false);

    if (!result || result.error) {
      setError("Invalid email or password.");
      return;
    }

    router.push("/home");
    router.refresh();
  }

  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 px-4 py-16">
      <header className="space-y-2 text-center">
        <h1 className="font-display text-3xl font-bold text-white">Sign in</h1>
        <p className="text-sm text-white/60">Pick up where you left off.</p>
      </header>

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

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="password" className="text-sm text-white/70">
              Password
            </label>
            <Link href="/auth/forgot-password" className="text-xs text-white/50 hover:text-watched-red">
              Forgot password?
            </Link>
          </div>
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

        {error ? <p className="text-sm text-watched-red">{error}</p> : null}

        <Button type="submit" variant="watched" className="w-full" loading={loading}>
          Sign in
        </Button>
      </form>

      <div className="grid gap-2">
        {(["google", "github", "discord"] as const).map((provider) => (
          <Button key={provider} variant="outline" onClick={() => signIn(provider, { callbackUrl: "/home" })}>
            Continue with {provider}
          </Button>
        ))}
      </div>

      <p className="text-center text-sm text-white/60">
        No account?{" "}
        <Link href="/auth/register" className="text-watched-red hover:underline">
          Create one
        </Link>
      </p>
    </main>
  );
}
