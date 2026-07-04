// Handles Socket.io events related to avatar position broadcast and relay.
import type { Server, Socket } from 'socket.io';
import type {
  IdentifyPayload,
  PeerInitPayload,
  PeerLeftPayload,
  PeerPositionPayload,
  PlayerState,
  PositionUpdatePayload,
} from 'shared/types';

const DEFAULT_DISPLAY_NAME = 'Guest';

// Prototype simplification: a single in-memory Map is the whole "spatial/presence service."
// Fine for a single Node process at demo scale (<20 concurrent users). Production version
// shards this across a clustered spatial/presence service backed by Redis, see HLD Section 3.5.
const players = new Map<string, PlayerState>();

// Tracked separately from `players` because a client's 'identify' event can arrive before its
// first 'position.update' (no PlayerState row exists yet to attach the name to).
const displayNames = new Map<string, string>();

// ─────────────────────────────────────────────────────────
// getPlayers()
// Purpose: exposes the current in-memory player map for other server-side services (e.g. the
// proximity tick in Section C) that need every player's latest known position.
// Reusability: read-only accessor — callers must not mutate the returned map directly.
// ─────────────────────────────────────────────────────────
export function getPlayers(): ReadonlyMap<string, PlayerState> {
  return players;
}

// ─────────────────────────────────────────────────────────
// registerPositionHandlers()
// Purpose: wires up position.update handling and disconnect cleanup for a single connected
// socket — relays each player's position to every other connected client.
// Reusability: called once per socket connection from index.ts; not reusable beyond that.
// ─────────────────────────────────────────────────────────
export function registerPositionHandlers(io: Server, socket: Socket): void {
  // Send the roster of already-connected players so a newly-joined client can render existing
  // avatars immediately, rather than waiting for each peer's next movement tick.
  const initPayload: PeerInitPayload = Array.from(players.values());
  socket.emit('peer.init', initPayload);

  socket.on('identify', ({ displayName }: IdentifyPayload) => {
    displayNames.set(socket.id, displayName);

    // If we already have a position for this socket, patch its name in place and re-broadcast
    // immediately rather than waiting for the next movement tick to pick up the new name.
    const existing = players.get(socket.id);
    if (existing) {
      const updated: PlayerState = { ...existing, displayName };
      players.set(socket.id, updated);
      const relayPayload: PeerPositionPayload = updated;
      socket.broadcast.emit('peer.position', relayPayload);
    }
  });

  socket.on('position.update', (payload: PositionUpdatePayload) => {
    try {
      const displayName = displayNames.get(socket.id) ?? DEFAULT_DISPLAY_NAME;
      const state: PlayerState = { ...payload, userId: socket.id, displayName };
      players.set(socket.id, state);

      // Relay to every other connected client; fire-and-forget semantics (a dropped frame
      // self-heals on the next tick), matching the HLD's WS delivery guarantees (Section 4.3).
      const relayPayload: PeerPositionPayload = state;
      socket.broadcast.emit('peer.position', relayPayload);
    } catch (err) {
      console.error(`[positionHandlers] failed to process position.update from ${socket.id}`, err);
      socket.emit('error', { message: 'Failed to process position update.' });
    }
  });

  socket.on('disconnect', () => {
    players.delete(socket.id);
    displayNames.delete(socket.id);
    const payload: PeerLeftPayload = { userId: socket.id };
    io.emit('peer.left', payload);
  });
}
