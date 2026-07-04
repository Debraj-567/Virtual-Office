// Single source of truth for domain types and Socket.io event payloads shared by client and server.

// ─────────────────────────────────────────────────────────
// Position / PlayerState
// Purpose: an avatar's location on the map plus enough metadata (seq, ts) for clients to discard
// stale/out-of-order updates and interpolate smoothly between ticks.
// Reusability: used by both server (authoritative in-memory PlayerState map) and client
// (rendering + local prediction) — do not redefine a parallel shape on either side.
// ─────────────────────────────────────────────────────────
export interface Position {
  x: number;
  y: number;
  heading: number;
}

export interface PlayerState extends Position {
  userId: string;
  displayName: string;
  seq: number;
  ts: number;
}

// Client → Server: sent at ~15-20Hz only while the local player is moving.
export interface PositionUpdatePayload extends Position {
  seq: number;
  ts: number;
}

// Client → Server: sent once on connect (and again if the user changes their name) so peers can
// render a real display name instead of a socket-id-derived placeholder. Kept separate from
// PositionUpdatePayload since the name rarely changes but position is sent at 15-20Hz.
export interface IdentifyPayload {
  displayName: string;
}

// Server → Client: a peer's position, relayed (and downsampled) from PositionUpdatePayload.
export type PeerPositionPayload = PlayerState;

// Server → Client: sent once when a player disconnects, so clients can remove their sprite.
export interface PeerLeftPayload {
  userId: string;
}

// Server → Client: sent once right after connecting, with every already-connected player's
// latest known position, so a newly-joined client doesn't wait for each peer's next move.
export type PeerInitPayload = PlayerState[];

// ─────────────────────────────────────────────────────────
// ProximityEnterPayload / ProximityLeavePayload
// Purpose: server → client notifications driving automatic LiveKit connect/disconnect as a
// user's nearest-peer set changes. All proximity pairs share one fixed LiveKit room (see
// server/src/services/proximityService.ts); livekitToken/Url/roomName are included on every
// enter event so the client can join on the first peer and no-op-rejoin is never needed.
// Reusability: consumed by client/src/hooks/useProximity.ts; produced by
// server/src/socket/proximityHandlers.ts — the single contract between the two.
// ─────────────────────────────────────────────────────────
export interface ProximityEnterPayload {
  peerId: string;
  distance: number;
  livekitToken: string;
  livekitUrl: string;
  roomName: string;
}

export interface ProximityLeavePayload {
  peerId: string;
}
