const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export function isTurnstileConfigured(): boolean {
  return Boolean(process.env.TURNSTILE_SECRET_KEY);
}

type SiteVerifyResponse = {
  success: boolean;
  "error-codes"?: string[];
};

/**
 * Server-side Cloudflare Turnstile validation.
 *
 * When TURNSTILE_SECRET_KEY is not set the check is skipped so local
 * development works without Cloudflare credentials. Production deployments
 * must set the secret to actually enforce the captcha.
 */
export async function verifyTurnstile(
  token: string | undefined,
  remoteIp?: string | null
): Promise<{ ok: true } | { ok: false; error: string }> {
  const secret = process.env.TURNSTILE_SECRET_KEY;

  if (!secret) {
    return { ok: true };
  }

  if (!token) {
    return { ok: false, error: "Captcha verification is required." };
  }

  const body = new URLSearchParams({ secret, response: token });
  if (remoteIp) {
    body.set("remoteip", remoteIp);
  }

  try {
    const response = await fetch(SITEVERIFY_URL, {
      method: "POST",
      body,
      cache: "no-store",
    });

    if (!response.ok) {
      return { ok: false, error: "Captcha verification failed." };
    }

    const result = (await response.json()) as SiteVerifyResponse;

    if (!result.success) {
      return { ok: false, error: "Captcha verification failed." };
    }

    return { ok: true };
  } catch {
    return { ok: false, error: "Captcha verification failed." };
  }
}
