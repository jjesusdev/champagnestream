import Link from "next/link";

interface PageProps {
  searchParams: { error?: string };
}

const MESSAGES: Record<string, string> = {
  Configuration: "Server configuration problem. Check the auth environment variables.",
  AccessDenied: "Access denied.",
  Verification: "The sign-in link expired.",
  CredentialsSignin: "Invalid email or password.",
  Default: "Could not sign you in.",
};

export default function AuthErrorPage({ searchParams }: PageProps) {
  const code = searchParams.error ?? "Default";
  const message = MESSAGES[code] ?? MESSAGES.Default;

  return (
    <main className="mx-auto flex max-w-md flex-col items-center gap-6 px-4 py-24 text-center">
      <h1 className="font-display text-3xl font-bold text-white">Sign-in failed</h1>
      <p className="text-white/60">{message}</p>
      <Link
        href="/auth/signin"
        className="rounded-lg bg-watched-red px-6 py-3 font-medium text-white hover:bg-watched-red/90"
      >
        Try again
      </Link>
    </main>
  );
}
