import { Message, realtime } from "@/lib/realtime";
import { redis } from "@/lib/redis";
import { Elysia } from "elysia";
import { nanoid } from "nanoid";
import { z } from "zod";
import { authMiddleware } from "./auth";

const ROOM_TTL_SECONDS = 60 * 10;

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

const rooms = new Elysia({ prefix: "/rooms" })
  .post("/create", async () => {
    const roomId = nanoid();

    await redis.hset(`meta:${roomId}`, {
      connected: [],
      createdAt: Date.now(),
    });

    await redis.expire(`meta:${roomId}`, ROOM_TTL_SECONDS);

    return { roomId };
  })
  .post(
    "/join",
    async ({ query, cookie, set }) => {
      const roomId = query.roomId;
      const meta = await redis.hgetall<{ connected: string[] }>(
        `meta:${roomId}`
      );

      if (!meta || Object.keys(meta).length === 0) {
        set.status = 404;
        return { error: "room-not-found" };
      }

      const connected = normalizeConnected(meta.connected);
      const existingToken = cookie["x-auth-token"]?.value as string | undefined;

      if (existingToken && connected.includes(existingToken)) {
        return { ok: true };
      }

      if (connected.length >= 2) {
        set.status = 409;
        return { error: "room-full" };
      }

      const token = nanoid();

      cookie["x-auth-token"].set({
        value: token,
        path: "/",
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
      });

      await redis.hset(`meta:${roomId}`, {
        connected: Array.from(new Set([...connected, token])),
      });

      return { ok: true };
    },
    { query: z.object({ roomId: z.string() }) }
  )
  .use(authMiddleware)
  .get(
    "/ttl",
    async ({ auth }) => {
      const ttl = await redis.ttl(`meta:${auth.roomId}`);

      return { ttl: ttl > 0 ? ttl : 0 };
    },

    { query: z.object({ roomId: z.string() }) }
  )
  .delete(
    "/",
    async ({ auth }) => {
      await realtime
        .channel(auth.roomId)
        .emit("chat.destroy", { isDestroyed: true });

      await Promise.all([
        redis.del(auth.roomId),
        redis.del(`meta:${auth.roomId}`),
        redis.del(`messages:${auth.roomId}`),
      ]);
    },
    { query: z.object({ roomId: z.string() }) }
  );

const messages = new Elysia({ prefix: "/messages" })
  .use(authMiddleware)
  .post(
    "/",
    async ({ body, auth }) => {
      const { sender, text } = body;
      const { roomId } = auth;

      const roomExists = await redis.exists(`meta:${roomId}`);

      if (!roomExists) {
        throw new Error("Room does not exist");
      }

      const message: Message = {
        id: nanoid(),
        sender,
        text,
        timestamp: Date.now(),
        roomId,
      };

      await redis.rpush(`messages:${roomId}`, {
        ...message,
        token: auth.token,
      });
      await realtime.channel(roomId).emit("chat.message", message);

      const remaining = await redis.ttl(`meta:${roomId}`);

      await Promise.all([
        redis.expire(`messages:${roomId}`, remaining),
        redis.expire(roomId, remaining),
      ]);
    },
    {
      query: z.object({ roomId: z.string() }),
      body: z.object({
        sender: z.string().max(100),
        text: z.string().max(500),
      }),
    }
  )
  .get(
    "/",
    async ({ auth }) => {
      const raw = await redis.lrange<Message>(`messages:${auth.roomId}`, 0, -1);

      const messages = raw.map((m) => ({
        ...m,
        token: auth.token === m.token ? auth.token : undefined,
      }));

      return messages;
    },
    {
      query: z.object({
        roomId: z.string(),
      }),
    }
  );

const app = new Elysia({ prefix: "/api" }).use(rooms).use(messages);

export const GET = app.fetch;
export const POST = app.fetch;
export const DELETE = app.fetch;

export type App = typeof app;
