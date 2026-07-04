// In-memory lock state for meeting rooms — pure state, no I/O, unit-testable.
import { MEETING_ROOM_LAYOUT } from 'shared/types';
import type { RoomLockStatesPayload } from 'shared/types';

// Prototype simplification: no ownership/role model exists yet (that's Section H), so any
// connected client may lock/unlock any room — see roomHandlers.ts. Production would gate this
// by "is this user currently a participant in the room."
const lockedRooms = new Map<string, boolean>(MEETING_ROOM_LAYOUT.map((room) => [room.id, false]));

// ─────────────────────────────────────────────────────────
// isRoomLocked()
// Purpose: checks whether a given room id is currently locked.
// Reusability: pure function, safe to call from the join route and socket handlers alike.
// ─────────────────────────────────────────────────────────
export function isRoomLocked(roomId: string): boolean {
  return lockedRooms.get(roomId) ?? false;
}

// ─────────────────────────────────────────────────────────
// toggleRoomLock()
// Purpose: flips a room's lock state and returns the new value.
// Reusability: pure state mutation, called only from roomHandlers.ts.
// ─────────────────────────────────────────────────────────
export function toggleRoomLock(roomId: string): boolean {
  const next = !isRoomLocked(roomId);
  lockedRooms.set(roomId, next);
  return next;
}

// ─────────────────────────────────────────────────────────
// getAllLockStates()
// Purpose: snapshots every room's current lock state, sent to a newly-connected client so it
// doesn't have to wait for the next lock/unlock event to know current state.
// Reusability: pure function, called once per new socket connection.
// ─────────────────────────────────────────────────────────
export function getAllLockStates(): RoomLockStatesPayload {
  return Array.from(lockedRooms.entries()).map(([roomId, locked]) => ({ roomId, locked }));
}
