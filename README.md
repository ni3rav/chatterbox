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

## CLI Client

Terminal-based CLI client available in `cli/` directory.

completely vibecoded and one-shotted even this readme too lol kept only on cli branch

```bash
cd cli && go build -o chatterbox.exe ./cmd/chatterbox
./chatterbox.exe room create
```

## Notes

- Rooms and messages live in Redis with expiry; room TTL is used for countdown.
- Realtime events (`chat.message`, `chat.destroy`) are emitted via Upstash Realtime.
