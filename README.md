# Virtual Office Prototype

Pitch-demo prototype: browser-based virtual office with 2D avatars, proximity audio/video,
meeting rooms, chat, whiteboard, presence, and an admin dashboard. See
`prototype/PROTOTYPE_AGENT_TASKS.md` for the full build spec and `system-design/system design.md`
for the production HLD this prototype simplifies from.

## Prerequisites

- Node 20 LTS (see `.nvmrc`)
- npm 10+

## Setup

```bash
npm install
cp .env.example .env   # fill in real values as later sections require them
```

## Running locally

Run the server and client in two terminals:

```bash
npm run dev:server   # http://localhost:4000
npm run dev:client   # http://localhost:5173
```

Open http://localhost:5173 — you should see a "Connected to server" indicator.

## Workspaces

- `shared/` — TypeScript types shared between client and server (Socket.io event payloads, domain
  types).
- `server/` — Express REST routes + Socket.io server (position relay, chat, presence, LiveKit
  token issuance).
- `client/` — React + Vite + PixiJS frontend.

## Linting & building

```bash
npm run lint
npm run build
```
