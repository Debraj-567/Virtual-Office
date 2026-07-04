// Overlays a Join/Leave button and a lock toggle on each meeting room, positioned at its world
// coordinates (no camera/pan/zoom in this prototype, so world coords map 1:1 to pixel offsets).
import { MEETING_ROOM_LAYOUT } from 'shared/types';

import { useMeetingRoom } from '../../hooks/useMeetingRoom';
import { useMeetingRoomStore } from '../../state/useMeetingRoomStore';

// ─────────────────────────────────────────────────────────
// MeetingRoomOverlay()
// Purpose: renders one control card per meeting room — Join/Leave for the room's dedicated
// LiveKit call (Section D), plus a lock toggle (any occupant may lock/unlock; no ownership model
// exists yet, see server/src/services/roomLockService.ts). A locked room blocks new joins but
// doesn't remove people already inside.
// Reusability: single overlay component, mounted once alongside MapCanvas in OfficePage.
// ─────────────────────────────────────────────────────────
export function MeetingRoomOverlay() {
  const activeRoomId = useMeetingRoomStore((s) => s.activeRoomId);
  const lockedRooms = useMeetingRoomStore((s) => s.lockedRooms);
  const joinError = useMeetingRoomStore((s) => s.joinError);
  const { joinRoom, leaveRoom, toggleLock } = useMeetingRoom();

  return (
    <div className="pointer-events-none absolute inset-0">
      {MEETING_ROOM_LAYOUT.map((room) => {
        const isActive = activeRoomId === room.id;
        const isLocked = lockedRooms[room.id] ?? false;
        const isDisabledJoin = !isActive && isLocked;

        return (
          <div
            key={room.id}
            className="pointer-events-auto absolute flex items-center gap-1.5 rounded-full border border-border bg-white px-2 py-1 shadow-card"
            style={{ left: room.x + room.width / 2, top: room.y - 18, transform: 'translate(-50%, -50%)' }}
          >
            <button
              type="button"
              onClick={() => (isActive ? leaveRoom() : void joinRoom(room.id))}
              disabled={isDisabledJoin}
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition ${
                isActive
                  ? 'bg-red-500 text-white hover:bg-red-600'
                  : isDisabledJoin
                    ? 'cursor-not-allowed bg-surface text-muted'
                    : 'bg-primary text-white hover:opacity-90'
              }`}
              title={isDisabledJoin ? 'This room is locked' : undefined}
            >
              {isActive ? 'Leave' : isDisabledJoin ? 'Locked' : 'Join'}
            </button>
            <button
              type="button"
              onClick={() => toggleLock(room.id)}
              aria-label={isLocked ? 'Unlock room' : 'Lock room'}
              className="flex h-5 w-5 items-center justify-center rounded-full text-xs text-muted transition hover:bg-surface"
            >
              {isLocked ? '🔒' : '🔓'}
            </button>
            {isActive && joinError && <span className="text-xs text-red-500">{joinError}</span>}
          </div>
        );
      })}
    </div>
  );
}
