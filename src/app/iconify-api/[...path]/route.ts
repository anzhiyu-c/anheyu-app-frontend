import { NextResponse } from "next/server";

/**
 * 同源 Iconify API 代理。
 *
 * 离线子集之外的新图标（例如后台手动填写的图标名）由 @iconify/react 回退到
 * 本接口，再由服务端向上游拉取并按 URL 缓存 7 天，避免浏览器直连
 * api.iconify.design / api.simplesvg.com / api.unisvg.com 带来的慢请求与失败。
 */

const ICONIFY_API_BASE = "https://api.iconify.design";
const PREFIX_PATTERN = /^[a-z0-9-]+\.json$/;
const ICONS_PATTERN = /^[a-zA-Z0-9_-]+(?:,[a-zA-Z0-9_-]+)*$/;
const MAX_ICONS_LENGTH = 4096;

export async function GET(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const file = (path || []).join("/");
  if (!PREFIX_PATTERN.test(file)) {
    return NextResponse.json({ error: "invalid icon set" }, { status: 400 });
  }

  const icons = new URL(request.url).searchParams.get("icons") ?? "";
  if (icons && (icons.length > MAX_ICONS_LENGTH || !ICONS_PATTERN.test(icons))) {
    return NextResponse.json({ error: "invalid icons" }, { status: 400 });
  }

  const upstreamUrl = `${ICONIFY_API_BASE}/${file}${icons ? `?icons=${encodeURIComponent(icons)}` : ""}`;

  try {
    const upstream = await fetch(upstreamUrl, {
      next: { revalidate: 60 * 60 * 24 * 7 },
      headers: { Accept: "application/json" },
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: upstream.status === 404 ? "icon set not found" : "upstream error" },
        { status: upstream.status === 404 ? 404 : 502 }
      );
    }

    const data = await upstream.json();
    if (!data || typeof data !== "object" || typeof (data as { prefix?: unknown }).prefix !== "string") {
      return NextResponse.json({ error: "icon set not found" }, { status: 404 });
    }
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      },
    });
  } catch {
    return NextResponse.json({ error: "upstream unavailable" }, { status: 502 });
  }
}
