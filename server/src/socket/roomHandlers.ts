// Handles Socket.io events for meeting-room lock state.
import type { Server, Socket } from 'socket.io';
import type { RoomLockChangedPayload, RoomLockStatesPayload, RoomToggleLockPayload } from 'shared/types';

import { getAllLockStates, toggleRoomLock } from '../services/roomLockService.js';

// ─────────────────────────────────────────────────────────
// registerRoomHandlers()
// Purpose: sends current lock states to a newly-connected client and relays lock/unlock toggles
// to every connected client.
// Reusability: called once per socket connection from index.ts; not reusable beyond that.
// ─────────────────────────────────────────────────────────
export function registerRoomHandlers(io: Server, socket: Socket): void {
  const initialStates: RoomLockStatesPayload = getAllLockStates();
  socket.emit('room.lockStates', initialStates);

  socket.on('room.toggleLock', ({ roomId }: RoomToggleLockPayload) => {
    try {
      const locked = toggleRoomLock(roomId);
      const payload: RoomLockChangedPayload = { roomId, locked };
      io.emit('room.lockChanged', payload);
    } catch (err) {
      console.error(`[roomHandlers] failed to toggle lock for ${roomId}`, err);
      socket.emit('error', { message: 'Failed to toggle room lock.' });
    }
  });
}
