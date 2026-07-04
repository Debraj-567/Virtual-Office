// One multiplexed Socket.io client instance, shared across the whole app.
import { io } from 'socket.io-client';

const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? 'http://localhost:4000';

// ─────────────────────────────────────────────────────────
// socket
// Purpose: the single Socket.io connection used by every feature (position, chat, presence,
// notifications) — event handlers are attached to this instance rather than creating new
// connections per feature.
// Reusability: import this instance anywhere on the client that needs to emit/listen for
// realtime events; do not instantiate a second client.
// ─────────────────────────────────────────────────────────
export const socket = io(SERVER_URL, {
  autoConnect: true,
});
