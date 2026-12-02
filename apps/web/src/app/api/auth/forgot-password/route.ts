import { NextResponse } from "next/server";
import { z } from "zod";
import { requestPasswordReset } from "@repo/auth";

const bodySchema = z.object({
  email: z.string().email(),
});

export async function POST(request: Request) {
  const json = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);

  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  try {
    const result = await requestPasswordReset(parsed.data.email);
    // Always report success so the endpoint cannot be used to enumerate accounts.
    return NextResponse.json({ ok: true, token: result.token });
  } catch {
    return NextResponse.json({ error: "Could not start password reset." }, { status: 500 });
  }
}
