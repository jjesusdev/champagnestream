const RESEND_ENDPOINT = "https://api.resend.com/emails";

export type EmailResult =
  | { delivered: true }
  | { delivered: false; reason: "not-configured" | "send-failed" };

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

function appBaseUrl(): string {
  const base =
    process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || "http://localhost:3000";
  return base.replace(/\/+$/, "");
}

export function buildPasswordResetUrl(token: string): string {
  return `${appBaseUrl()}/auth/reset-password?token=${encodeURIComponent(token)}`;
}

function resetEmailContent(resetUrl: string): { html: string; text: string } {
  const text = [
    "Someone asked to reset the password for your champagnestream account.",
    "",
    "Open this link to choose a new password. It expires in one hour and can only be used once:",
    resetUrl,
    "",
    "If you did not request this, you can ignore this email.",
  ].join("\n");

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#0b0b0f;font-family:ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif;color:#f5f5f7;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto;background:#141419;border:1px solid #2a2a33;border-radius:12px;">
      <tr>
        <td style="padding:28px;">
          <h1 style="margin:0 0 12px;font-size:20px;color:#ffffff;">Reset your password</h1>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.5;color:#b9b9c3;">
            Someone asked to reset the password for your champagnestream account.
            This link expires in one hour and can only be used once.
          </p>
          <p style="margin:0 0 24px;">
            <a href="${resetUrl}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#e50914;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;">
              Choose a new password
            </a>
          </p>
          <p style="margin:0;font-size:12px;line-height:1.5;color:#7a7a86;">
            If you did not request this, you can ignore this email.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { html, text };
}

/**
 * Sends the password reset link through Resend.
 *
 * The transport is deliberately dependency-free: a single authenticated POST to
 * the Resend API. When the transport is not configured we log the link in
 * development and log an error in production, but never throw — the caller must
 * not reveal whether an account exists.
 */
export async function sendPasswordResetEmail(
  to: string,
  resetUrl: string
): Promise<EmailResult> {
  if (!isEmailConfigured()) {
    if (process.env.NODE_ENV === "production") {
      console.error(
        "[auth] RESEND_API_KEY or EMAIL_FROM is missing; password reset email was not sent"
      );
    } else {
      console.info(`[auth] password reset link for ${to}: ${resetUrl}`);
    }
    return { delivered: false, reason: "not-configured" };
  }

  const { html, text } = resetEmailContent(resetUrl);

  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to,
        subject: "Reset your champagnestream password",
        html,
        text,
      }),
      cache: "no-store",
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      console.error(
        `[auth] Resend rejected the password reset email (${response.status}): ${body.slice(0, 300)}`
      );
      return { delivered: false, reason: "send-failed" };
    }

    const data = (await response.json().catch(() => ({}))) as { id?: string };
    console.info(
      `[auth] password reset email accepted by Resend${data.id ? ` (id=${data.id})` : ""}`
    );

    return { delivered: true };
  } catch (error) {
    console.error(
      `[auth] Could not reach Resend: ${error instanceof Error ? error.message : "unknown error"}`
    );
    return { delivered: false, reason: "send-failed" };
  }
}
