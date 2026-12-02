import { afterEach, describe, expect, it, vi } from "vitest";
import { buildPasswordResetUrl, isEmailConfigured, sendPasswordResetEmail } from "../src/email";

const TOKEN = "a".repeat(64);
const RESET_URL = `https://app.example.com/auth/reset-password?token=${TOKEN}`;

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("buildPasswordResetUrl", () => {
  it("uses NEXT_PUBLIC_APP_URL and strips trailing slashes", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://app.example.com///");
    expect(buildPasswordResetUrl(TOKEN)).toBe(RESET_URL);
  });

  it("falls back to NEXTAUTH_URL", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    vi.stubEnv("NEXTAUTH_URL", "http://localhost:3000");
    expect(buildPasswordResetUrl(TOKEN)).toBe(
      `http://localhost:3000/auth/reset-password?token=${TOKEN}`
    );
  });

  it("encodes the token", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://app.example.com");
    expect(buildPasswordResetUrl("a b/c")).toBe(
      "https://app.example.com/auth/reset-password?token=a%20b%2Fc"
    );
  });
});

describe("isEmailConfigured", () => {
  it("requires both the API key and the from address", () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("EMAIL_FROM", "");
    expect(isEmailConfigured()).toBe(false);

    vi.stubEnv("EMAIL_FROM", "champagnestream <no-reply@example.com>");
    expect(isEmailConfigured()).toBe(true);
  });
});

describe("sendPasswordResetEmail", () => {
  it("logs the link and skips the network when unconfigured in development", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("EMAIL_FROM", "");
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await sendPasswordResetEmail("user@example.com", RESET_URL);

    expect(result).toEqual({ delivered: false, reason: "not-configured" });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(info).toHaveBeenCalledWith(expect.stringContaining(RESET_URL));
  });

  it("logs an error and skips the network when unconfigured in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("EMAIL_FROM", "");
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await sendPasswordResetEmail("user@example.com", RESET_URL);

    expect(result).toEqual({ delivered: false, reason: "not-configured" });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith(expect.stringContaining("not sent"));
  });

  it("posts the reset link to Resend", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_key");
    vi.stubEnv("EMAIL_FROM", "champagnestream <no-reply@example.com>");
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ id: "email_1" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await sendPasswordResetEmail("user@example.com", RESET_URL);

    expect(result).toEqual({ delivered: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.method).toBe("POST");
    expect(init.headers).toMatchObject({ authorization: "Bearer re_test_key" });

    const body = JSON.parse(String(init.body)) as {
      from: string;
      to: string;
      subject: string;
      html: string;
      text: string;
    };
    expect(body.from).toBe("champagnestream <no-reply@example.com>");
    expect(body.to).toBe("user@example.com");
    expect(body.subject).toContain("password");
    expect(body.html).toContain(RESET_URL);
    expect(body.text).toContain(RESET_URL);
  });

  it("reports a failed send when Resend rejects the request", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_key");
    vi.stubEnv("EMAIL_FROM", "no-reply@example.com");
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("invalid from", { status: 422 }))
    );

    const result = await sendPasswordResetEmail("user@example.com", RESET_URL);

    expect(result).toEqual({ delivered: false, reason: "send-failed" });
    expect(error).toHaveBeenCalledWith(expect.stringContaining("422"));
  });

  it("reports a failed send when the network throws", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_key");
    vi.stubEnv("EMAIL_FROM", "no-reply@example.com");
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("ECONNRESET")));

    const result = await sendPasswordResetEmail("user@example.com", RESET_URL);

    expect(result).toEqual({ delivered: false, reason: "send-failed" });
  });
});
