import { nanoid } from "nanoid";
import { NextRequest, NextResponse } from "next/server";
import { redis } from "./lib/redis";

const normalizeConnected = (value: unknown): string[] => {
  if (Array.isArray(value)) {
    return value.filter((v): v is string => typeof v === "string");
  }

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) {
        return parsed.filter((v): v is string => typeof v === "string");
      }
    } catch {
      // fall through to comma-split
    }

    return value
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);
  }

  return [];
};

const isBot = (userAgent: string) => {
  return /bot|crawl|spider|slurp|facebookexternalhit|embedder|preview|curl|wget|python-requests/i.test(
    userAgent
  );
};

export const proxy = async (req: NextRequest) => {
  const pathName = req.nextUrl.pathname;
  const roomMatch = pathName.match(/^\/room\/([^/]+)$/);

  if (!roomMatch)
    return NextResponse.redirect(new URL("/?error=no-match", req.url));

  const roomId = roomMatch[1];

  const meta = await redis.hgetall<{ connected: string[] }>(`meta:${roomId}`);

  if (!meta || Object.keys(meta).length === 0)
    return NextResponse.redirect(new URL("/?error=room-not-found", req.url));

  const userAgent = req.headers.get("user-agent") ?? "";
  if (isBot(userAgent)) {
    // Allow unfurlers/crawlers without consuming capacity or issuing cookies
    return NextResponse.next();
  }

  const connected = normalizeConnected(meta.connected);
  const existingToken = req.cookies.get("x-auth-token")?.value;

  if (existingToken && connected.includes(existingToken))
    return NextResponse.next();

  if (connected.length >= 2)
    return NextResponse.redirect(new URL("/?error=room-full", req.url));

  const token = nanoid();

  const response = NextResponse.next();
  response.cookies.set("x-auth-token", token, {
    path: "/",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
  });

  await redis.hset(`meta:${roomId}`, {
    connected: Array.from(new Set([...connected, token])),
  });

  return response;
};

export const config = {
  matcher: "/room/:path*",
};
