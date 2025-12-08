## Stack

- Bun as package manager
- Next.js (App Router, React Query)
- Elysia API routes (under `/api`)
- Redis (Upstash) for storage and TTL
- Upstash Realtime for live chat events

## Develop

```bash
bun run dev   # or bun dev / pnpm dev / yarn dev
```

App runs at http://localhost:3000.

## Notes

- Rooms and messages live in Redis with expiry; room TTL is used for countdown.
- Realtime events (`chat.message`, `chat.destroy`) are emitted via Upstash Realtime.
