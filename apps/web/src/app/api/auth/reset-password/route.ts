import { NextResponse } from "next/server";
import { z } from "zod";
import { resetPassword } from "@repo/auth";

const bodySchema = z.object({
  token: z.string().min(32).max(128),
  password: z.string().min(8).max(100),
});

export async function POST(request: Request) {
  const json = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Password must be at least 8 characters and the reset link must be valid." },
      { status: 400 }
    );
  }

  try {
    await resetPassword(parsed.data.token, parsed.data.password);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not reset password.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
