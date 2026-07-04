# Virtual Office Prototype — Agent Build Specification & Task List

**Purpose of this document:** this is the single source of truth for the coding agent building the Virtual Office pitch-demo prototype. Part 1 defines the stack, project structure, and coding norms — read and internalize all of Part 1 before writing a single line of code. Part 2 is the task list, organized section by section in the exact order sections should be built. Do not reorder sections and do not start a section before the previous one is verified and committed.

Source documents this spec is derived from: `system-design/system design.md` (full production HLD) and `virtual-office-prototype-plan.md` (scope decisions: what's real vs. mocked for a polished pitch demo).

---

# PART 1 — READ BEFORE WRITING ANY CODE

## 1. Project Summary

A browser-based "virtual office": users move 2D avatars around a floor map; getting close to another avatar auto-starts a live audio/video call (proximity presence); users can also join persistent meeting rooms, chat, co-edit a whiteboard, see each other's presence status, and an admin gets a small analytics dashboard. This build is a **pitch-demo prototype**: it must look and feel finished for a scripted 5–10 minute walkthrough. It does **not** need to be production-scalable, multi-tenant, or hardened — see Section 6 (Non-Goals) for what to deliberately skip.

## 2. Tech Stack (exact — do not substitute without flagging it)

| Concern | Choice | Notes |
|---|---|---|
| Language | **TypeScript** everywhere (client, server, shared) | `strict: true` in every `tsconfig.json`. No `.js` files except config files that require it. |
| Package manager | **npm**, using npm workspaces | One root `package.json` with `workspaces: ["client", "server", "shared"]`. |
| Node version | **Node 20 LTS** | Pin in `.nvmrc` and `engines` field. |
| Frontend framework | **React 18** + **Vite** | Functional components + hooks only. No class components. |
| Map/avatar rendering | **PixiJS** (`pixi.js`) | Canvas/WebGL 2D scene for the map, avatars as sprites. |
| Client state management | **Zustand** | One small store per domain (user, presence, chat, proximity) — not one giant global store. |
| Styling | **Tailwind CSS** | No CSS-in-JS libraries, no separate hand-written CSS files except `index.css` for Tailwind directives. |
| Realtime transport (position/chat/presence) | **Socket.io** (client + server) | One multiplexed connection per client, event-based, mirrors the envelope pattern in the HLD but implemented via Socket.io's native event API — do not hand-roll a message envelope on top of Socket.io. |
| Video/audio/screen-share | **LiveKit Cloud** (`livekit-client` on frontend, `livekit-server-sdk` on backend for token generation) | Free tier. Server issues short-lived LiveKit access tokens; client never talks to LiveKit's admin API directly. |
| Whiteboard | **tldraw** (`tldraw` npm package) | Use its built-in multiplayer sync (or `@tldraw/sync` if using their hosted sync) rather than hand-building CRDT logic. |
| Auth | **Supabase Auth** (`@supabase/supabase-js`) | Email magic-link or Google OAuth sign-in. |
| Database | **Supabase Postgres** (hosted free tier) | Accessed via `@supabase/supabase-js` from the server only — client never talks to Supabase's DB directly except through Supabase Auth. |
| Charts (admin dashboard) | **Recharts** | Simple line/bar charts, no heavier charting library. |
| Backend framework | **Express** (for REST endpoints: LiveKit token issuance, admin data) + **Socket.io server** attached to the same HTTP server | One Node process for the whole backend — no microservices, no message broker, no Redis/NATS. |
| Linting/formatting | **ESLint** + **Prettier** | See Section 4.1 for exact rules. |
| Hosting target (not required to deploy during build, but structure for it) | Client → **Vercel**; Server → **Render or Railway** | Keep client and server independently deployable (separate `package.json`, separate build output). |

**Do not introduce:** Kubernetes/k3s, NATS/JetStream, MinIO, Redis, Coturn, Kafka, a second database engine, GraphQL, a monorepo tool beyond npm workspaces (no Nx/Turborepo needed at this size), or any self-hosted media server. If a task seems to need one of these, stop and flag it instead of adding it.

## 3. Repository Structure

Create exactly this skeleton before writing feature code:

```
virtual-office-prototype/
├── package.json                  # root, npm workspaces
├── tsconfig.base.json            # shared strict TS config, extended by client/server/shared
├── .nvmrc                        # "20"
├── .eslintrc.cjs
├── .prettierrc
├── .env.example                  # every required env var, no real secrets
├── README.md                     # how to run client+server locally
├── shared/
│   ├── package.json
│   └── src/
│       └── types.ts              # Socket.io event payloads, shared domain types (User, Position, ChatMessage, RoomInfo, etc.) — single source of truth imported by both client and server
├── server/
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts              # Express + HTTP server + Socket.io bootstrap
│       ├── socket/
│       │   ├── positionHandlers.ts
│       │   ├── chatHandlers.ts
│       │   └── presenceHandlers.ts
│       ├── services/
│       │   ├── proximityService.ts     # pure distance/nearest-N logic, unit-testable, no I/O
│       │   ├── livekitTokenService.ts  # issues LiveKit JWTs
│       │   └── supabaseService.ts      # thin wrapper around supabase-js calls
│       ├── routes/
│       │   ├── auth.ts
│       │   ├── rooms.ts
│       │   └── admin.ts
│       └── config/
│           └── env.ts            # single place that reads/validates process.env
└── client/
    ├── package.json
    ├── vite.config.ts
    ├── tailwind.config.ts
    ├── tsconfig.json
    └── src/
        ├── main.tsx
        ├── App.tsx
        ├── lib/
        │   ├── socket.ts         # one Socket.io client instance, exported
        │   ├── supabaseClient.ts
        │   └── livekitClient.ts
        ├── state/
        │   ├── useUserStore.ts
        │   ├── usePresenceStore.ts
        │   └── useChatStore.ts
        ├── hooks/
        │   ├── useProximity.ts
        │   └── useLiveKitRoom.ts
        ├── pixi/
        │   ├── MapCanvas.tsx
        │   └── avatarSprite.ts
        ├── components/
        │   ├── map/
        │   ├── chat/
        │   ├── whiteboard/
        │   ├── admin/
        │   ├── auth/
        │   └── notifications/
        └── pages/
            ├── LoginPage.tsx
            ├── OfficePage.tsx
            └── AdminPage.tsx
```

Every new file must fit into this structure. If a task needs a file not covered above, place it by responsibility (a hook goes in `hooks/`, a pure function goes in `services/` or a client-side `lib/`) rather than dropping it wherever is convenient.

## 4. Coding Standards

### 4.1 Language & Style Rules
- TypeScript `strict: true`, no implicit `any`. If `any` is truly unavoidable, write `// eslint-disable-next-line @typescript-eslint/no-explicit-any — <reason>` directly above it explaining why.
- Prettier config: 2-space indent, single quotes, semicolons required, trailing commas (`es5`), 100-char line width.
- ESLint: `no-unused-vars`, `prefer-const`, `no-var`, `eqeqeq`, consistent import ordering (external packages, then `shared/`, then relative imports).
- Naming: `PascalCase` for React components and types/interfaces, `camelCase` for variables/functions, `kebab-case` for filenames except React component files which are `PascalCase.tsx`, `SCREAMING_SNAKE_CASE` for constants that are truly fixed (e.g., `PROXIMITY_RADIUS_PX`).
- No magic numbers in logic — hoist them to named constants near the top of the file or in a `constants.ts`.
- Prefer early returns over deeply nested `if` blocks. Prefer small, single-purpose functions over one large function — if a function exceeds ~40 lines, look for a natural place to split it.

### 4.2 Comment & Documentation Conventions

Every file starts with a one-line file-header comment stating its single responsibility:

```ts
// Handles Socket.io events related to avatar position broadcast and relay.
```

Every exported function, hook, or component gets a short header comment directly above it, in this shape — purpose, then a note on reusability:

```ts
// ─────────────────────────────────────────────────────────
// computeNearestPeers()
// Purpose: given the current user's position and the full list of
// connected peers, returns the nearest N peers within the proximity
// radius, sorted by distance ascending.
// Reusability: pure function, no I/O or side effects — safe to call
// from both the server (authoritative check) and the client (local
// prediction/UI), and safe to unit test in isolation.
// ─────────────────────────────────────────────────────────
export function computeNearestPeers(
  self: Position,
  peers: Position[],
  radiusPx: number,
  maxPeers: number
): Position[] {
  // ...
}
```

Inside a non-trivial function, add a one-line comment above each logical chunk (not above every single line) describing what that chunk does, e.g.:

```ts
// Filter to peers within the raw proximity radius before ranking.
const withinRadius = peers.filter((p) => distance(self, p) <= radiusPx);

// Rank by distance and cap at maxPeers so per-user media cost stays bounded.
const nearest = withinRadius.sort(byDistanceTo(self)).slice(0, maxPeers);
```

Rules:
- Comments explain **why** and **what this chunk accomplishes**, never just restate the code line-by-line (`i++ // increment i` is not acceptable).
- Whenever a function/module is written so it can be reused elsewhere (e.g., a distance calculation, a socket event validator, a formatting helper), explicitly say so in the header comment, as shown above — this is required, not optional, since it's how the next person (or the next task) knows what already exists instead of re-implementing it.
- If a task in Part 2 explicitly deviates from the full production HLD (e.g., "skip the grid partitioning, do brute-force distance check"), add a one-line comment noting the simplification and pointing at what a production version would do differently, e.g.: `// Prototype simplification: brute-force O(n²) check — fine below ~20 concurrent users. Production version uses a spatial grid, see HLD §6.1.`

### 4.3 Clean Code Rules
- Single Responsibility: one function/component does one thing. A React component that both renders UI and contains complex business logic should be split into a hook (logic) + a component (render).
- DRY: if the same logic appears twice, extract it into `shared/` (if used by both client and server) or a local `lib`/`hooks` module. Do not copy-paste.
- Fail loudly in development: never silently swallow an error in a `catch` block — at minimum `console.error` with context, and surface a user-visible fallback where relevant (a toast, an error boundary).
- Keep components presentational where possible; push data-fetching and socket logic into hooks (`useProximity`, `useChatStore`, etc.) so components stay easy to read.
- No dead code, no commented-out old implementations left in the codebase — delete them (git history preserves them).

### 4.4 Error Handling
- All Socket.io event handlers wrap their body in try/catch and emit a typed `error` event back to the client on failure rather than crashing the server process.
- All Express routes use a shared error-handling middleware rather than ad-hoc `res.status(500)` scattered per-route.
- Environment variables are validated once at server startup (`config/env.ts`) — fail fast with a clear message if a required var is missing, rather than failing deep inside unrelated code later.

### 4.5 Git & Commit Discipline
- One commit per completed, verified task-list section (Part 2, Sections A–K) — do not bundle multiple sections into one commit.
- Conventional Commits format: `feat(map): add pixi canvas with multiplayer position sync`, `feat(proximity): add nearest-neighbor LiveKit auto-join`, `chore(setup): scaffold npm workspaces`.
- Never commit `.env` or real secrets — only `.env.example` with placeholder values.

## 5. Architecture Recap

```
[Browser: React + PixiJS + Socket.io client + LiveKit client SDK + tldraw]
        ↓ HTTPS (Vercel)                  ↓ WSS                      ↓ WebRTC
   [Vercel static hosting]      [Node.js + Express + Socket.io,    [LiveKit Cloud]
                                 single process, Render/Railway]   (SFU + TURN + optional egress)
                                        ↓
                                [Supabase (Postgres + Auth)]
```

One Node process holds all server logic (position relay, proximity calc, chat, presence, room/booking metadata) in memory or in Supabase — no event bus, no cache tier, no self-hosted object storage.

## 6. Explicit Non-Goals (do not build these; mock/skip per the plan doc)

- Self-hosted LiveKit/Coturn/k3s/NATS/MinIO/Redis/Postgres — use the hosted equivalents listed in Section 2.
- Real segmented-recording reliability pipeline (lease fencing, retry/resume) — recording is either fully mocked (indicator + pre-made sample clip) or, at most, LiveKit Cloud's built-in Egress with no custom reliability logic.
- Real two-way Google/Microsoft calendar sync — seed a few realistic fake events/bookings in Supabase instead.
- Postgres Row-Level Security / true multi-tenant org isolation, GDPR export/delete tooling, audit logging.
- Any HA/failover logic, observability stack (Prometheus/Loki/Grafana), or CI/CD/GitOps pipeline.
- Email and Web Push notifications — in-app toast only.
- The uniform spatial-grid partitioning from the HLD — brute-force distance checks are fine at demo scale (see the comment convention in 4.2 for how to note this simplification in code).

## 7. Environment & Secrets

`.env.example` (root) must list, with placeholder values and one-line comments explaining each:
```
# Supabase
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=   # server-side only, never exposed to client

# LiveKit Cloud
LIVEKIT_API_KEY=
LIVEKIT_API_SECRET=
LIVEKIT_WS_URL=

# Server
PORT=4000
CLIENT_ORIGIN=http://localhost:5173
```

---

# PART 2 — TASK LIST (execute in order, section by section)

For every section: complete all tasks in the section → run `npm run lint` and `npm run build` in the affected workspace(s) → manually verify per that section's "Verify" line → commit per Section 4.5 → only then move to the next section.

## Section A — Project Scaffolding & Tooling
- [ ] Initialize root repo, `git init`, root `package.json` with npm workspaces (`client`, `server`, `shared`).
- [ ] Create `shared/` package with `types.ts` stubbed out (empty interfaces to be filled in as later sections need them).
- [ ] Scaffold `client/` with Vite + React + TypeScript template; install Tailwind and configure `tailwind.config.ts` + `index.css`.
- [ ] Scaffold `server/` with TypeScript, Express, Socket.io, `ts-node-dev` (or `tsx`) for local dev reload.
- [ ] Add root-level ESLint + Prettier config per Section 4.1, applied to both `client` and `server`.
- [ ] Add `.env.example`, `.nvmrc`, `README.md` with local run instructions (`npm install`, `npm run dev` for both workspaces).
- [ ] Wire a minimal "hello world" Socket.io round-trip: client connects, server logs the connection, client shows "connected" in the UI.
- **Verify:** `npm run dev` in both workspaces, open the client, see a "connected to server" indicator with no console errors.

## Section B — Map & Multiplayer Movement (F1)
- [ ] Define `Position` and `PlayerState` types in `shared/types.ts` (userId, x, y, heading, seq, ts).
- [ ] Build `MapCanvas.tsx` using PixiJS: renders a fixed-size tile/grid background and one sprite per connected player.
- [ ] Implement WASD/arrow-key movement on the client, sending `position.update` events over Socket.io at ~15–20Hz only while moving.
- [ ] Server `positionHandlers.ts`: relay each player's position to all other connected clients (`peer.position` event); maintain an in-memory `Map<socketId, PlayerState>`.
- [ ] Client-side interpolation: smooth peer sprite movement between received updates rather than snapping, so movement looks fluid even at a relay rate below the client's render rate.
- [ ] Handle disconnect: remove the player's sprite for everyone when their socket disconnects.
- **Verify:** open two browser tabs (or one normal + one incognito), move an avatar in each, confirm both see each other move smoothly with no visible teleporting.

## Section C — Proximity-Based Audio/Video via LiveKit Cloud (F2)
- [ ] Sign up for LiveKit Cloud free tier; store API key/secret/ws URL in `.env`.
- [ ] `livekitTokenService.ts` on the server: issues a short-lived LiveKit access token scoped to a given room name + identity, exposed via a `POST /api/livekit/token` route.
- [ ] `proximityService.ts`: pure function `computeNearestPeers()` per the template in Section 4.2 — given all current positions, returns each user's nearest peers within radius, capped at a small constant (e.g., 8, matching the HLD's cap, but note in a comment that at demo scale this cap rarely binds).
- [ ] Server runs `proximityService` on a tick (e.g., every 200ms) over the in-memory position map, and emits `proximity.enter` / `proximity.leave` events to affected clients when their nearest-peer set changes.
- [ ] Client `useProximity.ts` hook: on `proximity.enter`, requests a LiveKit token for a room keyed to the proximity pair/cluster and joins via `livekit-client`; on `proximity.leave`, disconnects from that LiveKit room.
- [ ] Render video/audio tiles near the relevant avatars on the map when a LiveKit track is active.
- [ ] Client-side volume falloff: scale remote audio gain by distance (closer = louder), recomputed on each position tick.
- **Verify:** two tabs with camera/mic permitted, walk the avatars together — video/audio should connect automatically; walk apart — it should disconnect automatically. No manual "call" button needed for this flow.

## Section D — Meeting Rooms (F3, partial)
- [ ] Define `RoomInfo` type (id, name, type: `instant` | `scheduled`, maxParticipants) in `shared/types.ts`.
- [ ] Mark a few zones on the map as clickable "meeting rooms."
- [ ] Clicking a room zone calls `POST /api/rooms/:id/join`, which issues a LiveKit token for that room's fixed LiveKit room name (independent from proximity rooms).
- [ ] Add a "Start meeting" / "Join" UI affordance and a screen-share toggle (LiveKit's built-in screen-share track).
- [ ] Seed 2–3 "scheduled" bookings directly in Supabase (no real scheduling UI/conflict logic needed) and show them in a simple "Upcoming meetings" list.
- **Verify:** click into a room zone from two tabs, confirm both land in the same LiveKit room (separate from any proximity-based call), and screen share works from one side.

## Section E — Team Chat (F5)
- [ ] Define `ChatMessage` type in `shared/types.ts`.
- [ ] Server `chatHandlers.ts`: receives `chat.send`, persists the message to Supabase, broadcasts `chat.message` to relevant clients.
- [ ] Client chat panel component: channel list (can be a single hardcoded "general" channel plus DMs), message list, input box.
- [ ] On load, fetch recent history for the active channel from Supabase via a server route, so refreshing the page doesn't lose history.
- **Verify:** send a message from one tab, see it appear live in the other tab; refresh the page and confirm history persists.

## Section F — Presence (F7, simplified)
- [ ] Define a simple presence state per user: `online | away | in-meeting`, no grace-period/flapping state machine.
- [ ] Derive `in-meeting` directly from "is this user currently connected to any LiveKit room" (proximity or meeting room).
- [ ] Derive `away` from a basic client-side idle timer (no input for N minutes).
- [ ] Broadcast `presence.updated` on state changes; render a colored dot + label next to each avatar/name.
- **Verify:** join a meeting room and confirm your dot shows "in a meeting" for other users; leave, and confirm it reverts.

## Section G — Whiteboard (F6, whiteboard only)
- [ ] Add `tldraw` to the client; embed it as a panel/modal reachable from a meeting room.
- [ ] Wire up its multiplayer sync so two connected clients see the same strokes live (use tldraw's own sync mechanism rather than custom CRDT code).
- **Verify:** open the whiteboard from two tabs simultaneously, draw from both, confirm both see the same board update live.

## Section H — Auth, Admin Dashboard, Seeded Calendar (F8 mocked, F9)
- [ ] Wire up Supabase Auth (Google or magic-link) as the login screen; gate the office map behind a logged-in session.
- [ ] Add a minimal two-role model (`admin`, `member`) stored on the Supabase `users`/`profiles` table; no RLS enforcement needed, just a client-side/route-level check gating the admin page.
- [ ] Build `AdminPage.tsx`: a Recharts line/bar chart of live active-user count and messages-sent-today (real, cheap to compute from in-memory/Supabase counts), plus a couple of plausible static figures (e.g., "recording storage used") clearly seeded, not left as placeholder text like "Lorem ipsum."
- [ ] Seed a handful of realistic fake calendar events/bookings in Supabase and render them in a simple calendar/list view — no live OAuth sync.
- **Verify:** log in, confirm only an admin-flagged account can reach `/admin`, confirm the charts reflect real live activity generated during a test session.

## Section I — Notifications (F10, in-app only)
- [ ] Server emits a `notification` event on key moments (e.g., someone starts a meeting, someone joins a room).
- [ ] Client renders these as a toast/badge component; no email or Web Push integration.
- **Verify:** start a meeting from one tab, confirm a toast appears for other connected users.

## Section J — Recording (F4, stretch/optional — do only after everything above is verified)
- [ ] Default path: mock it — show a "● REC" indicator while in a meeting room, and a static "Recordings" list backed by one pre-made sample video file, no real capture pipeline.
- [ ] Optional upgrade (only if time remains): enable LiveKit Cloud's built-in Egress for the meeting-room use case and list real recordings from it — do not build any custom segment/retry/lease logic per the HLD's production design; if LiveKit Cloud egress isn't trivial to wire up in a short session, fall back to the mock.
- **Verify:** the "Recordings" tab shows at least one playable item, real or sample.

## Section K — Polish, Config, and Deployment Prep
- [ ] Replace any placeholder copy/seed data with realistic names/messages/events (Section 4 of the plan doc — plausibility matters more than volume).
- [ ] Add loading/error states for network hiccups (LiveKit connect failure, socket disconnect) so a live demo degrades gracefully rather than showing a blank screen.
- [ ] Deploy client to Vercel and server to Render/Railway; confirm the deployed URLs work end-to-end (not just localhost) — do this well before the actual pitch.
- [ ] Do a full rehearsal run of the golden-path script from the plan doc, on the deployed URLs, on the actual network the demo will happen on if possible.
- [ ] Record a full local screen-capture fallback of a successful run, in case live network fails during the real pitch.
- **Verify:** a full run-through of the golden-path script end-to-end with zero manual server restarts or console errors.

---

# PART 3 — FINAL DEFINITION OF DONE

- [ ] Every section in Part 2 is complete, individually verified, and committed separately per Section 4.5.
- [ ] `npm run lint` and `npm run build` pass cleanly in `client`, `server`, and `shared`.
- [ ] No `console.error`/unhandled promise rejections during a full golden-path run.
- [ ] No secrets committed; `.env.example` is up to date with every var actually used.
- [ ] The deployed (non-localhost) version has been rehearsed at least twice.
- [ ] Every exported function/component has the header comment described in Section 4.2, and every deliberate simplification vs. the production HLD is marked with a one-line comment pointing at the relevant HLD section.
