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

// ─────────────────────────────────────────────────────────
// MeetingRoomInfo / MEETING_ROOM_LAYOUT
// Purpose: the single source of truth for meeting-room identity and bounds — the server uses
// the id to validate POST /api/rooms/:id/join and to key lock state; the client uses the same
// array (x/y/width/height) to draw each room and position its join/lock overlay, so the two
// never drift out of sync.
// Reusability: imported by client/src/pixi/officeZones.ts (drawing),
// client/src/components/map/MeetingRoomOverlay.tsx (interactive overlay), and
// server/src/routes/rooms.ts (join validation).
// ─────────────────────────────────────────────────────────
export interface MeetingRoomInfo {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export const MEETING_ROOM_LAYOUT: MeetingRoomInfo[] = [
  { id: 'meeting-room-1', name: 'Meeting Room 1', x: 80, y: 1000, width: 330, height: 160 },
  { id: 'meeting-room-2', name: 'Meeting Room 2', x: 450, y: 1000, width: 330, height: 160 },
  { id: 'conference-room', name: 'Conference Room', x: 820, y: 1000, width: 330, height: 160 },
  { id: 'board-room', name: 'Board Room', x: 1190, y: 1000, width: 330, height: 160 },
];

// Server → Client: the room-join REST response. Kept separate from ProximityEnterPayload even
// though the shape overlaps, since meeting-room tokens are fetched via REST (explicit user
// action) while proximity tokens are pushed via socket (automatic) — different trigger, same
// LiveKit join mechanics.
export interface RoomJoinResponse {
  livekitToken: string;
  livekitUrl: string;
  roomName: string;
}

// Client → Server: request to lock/unlock a room. No ownership/role model exists yet (that's
// Section H), so any connected client may toggle any room's lock — a prototype simplification
// noted here rather than silently pretending to enforce permissions it doesn't have.
export interface RoomToggleLockPayload {
  roomId: string;
}

// Server → Client: broadcast whenever a room's lock state changes, and also sent as an array
// right after connecting so a newly-joined client sees current lock state immediately.
export interface RoomLockChangedPayload {
  roomId: string;
  locked: boolean;
}
export type RoomLockStatesPayload = RoomLockChangedPayload[];

// A small fixed emoji set (not free-text) — avoids needing to sanitize arbitrary user input for
// what is purely a decorative reaction.
export const ALLOWED_REACTION_EMOJIS = ['👍', '❤️', '😂', '👋', '🎉'] as const;
export type ReactionEmoji = (typeof ALLOWED_REACTION_EMOJIS)[number];

// Client → Server → Client: a floating emoji reaction. Broadcast to everyone rather than
// proximity-scoped, since reactions are infrequent, tiny payloads and simplicity here outweighs
// the (currently nonexistent) cost of a wider fan-out at demo scale.
export interface ReactionPayload {
  userId: string;
  emoji: ReactionEmoji;
}
