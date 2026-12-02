// language: TypeScript, file: apps/web/src/app/api/iptv/proxy/route.ts
// GET /api/iptv/proxy?u=<url> - proxy HLS segments with URI rewriting for relative paths

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@repo/auth";
import { assertPublicHttpUrl } from "@repo/sources/http";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const u = searchParams.get("u");
  if (!u) return NextResponse.json({ error: "Missing 'u' parameter" }, { status: 400 });

  let targetUrl: URL;
  try {
    targetUrl = await assertPublicHttpUrl(u);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Invalid URL" }, { status: 400 });
  }

  // Fetch the target
  const res = await fetch(targetUrl.toString(), {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; watched-clone/1.0)",
      ...(request.headers.get("Referer") ? { Referer: request.headers.get("Referer")! } : {}),
    },
  });

  if (!res.ok) {
    return NextResponse.json({ error: `Upstream error: ${res.status}` }, { status: 502 });
  }

  const contentType = res.headers.get("Content-Type") ?? "";
  const isM3U8 = contentType.includes("mpegurl") || contentType.includes("vnd.apple.mpegurl") || targetUrl.pathname.endsWith(".m3u8");

  if (!isM3U8) {
    // Pass through non-HLS content (segments, keys)
    const headers = new Headers(res.headers);
    headers.delete("Content-Encoding"); // Let Next handle compression
    return new NextResponse(res.body, { status: res.status, headers });
  }

  // Rewrite m3u8: replace relative URIs with proxied absolute URLs
  const text = await res.text();
  const baseUrl = targetUrl.origin + targetUrl.pathname.substring(0, targetUrl.pathname.lastIndexOf("/") + 1);

  const rewritten = text
    .split("\n")
    .map((line) => {
      const trimmed = line.trim();
      if (trimmed.startsWith("#") || !trimmed) return line;
      // Relative URI in playlist
      try {
        const absolute = new URL(trimmed, baseUrl).toString();
        const proxyUrl = new URL("/api/iptv/proxy", request.url);
        proxyUrl.searchParams.set("u", absolute);
        return proxyUrl.toString();
      } catch {
        return line;
      }
    })
    .join("\n");

  return new NextResponse(rewritten, {
    headers: { "Content-Type": "application/vnd.apple.mpegurl", "Cache-Control": "no-store" },
  });
}