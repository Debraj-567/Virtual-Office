// REST route for joining a meeting room's dedicated LiveKit room.
import { Router } from 'express';
import { MEETING_ROOM_LAYOUT } from 'shared/types';
import type { RoomJoinResponse } from 'shared/types';

import type { Env } from '../config/env.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { createLivekitToken } from '../services/livekitTokenService.js';
import { isRoomLocked } from '../services/roomLockService.js';

// ─────────────────────────────────────────────────────────
// createRoomsRouter()
// Purpose: exposes POST /api/rooms/:id/join — validates the room id and lock state, then issues
// a LiveKit token for that room's fixed room name. Independent of proximity: this room is keyed
// to the room id, not to spatial position, per Section D.
// Reusability: factory takes the already-validated env, mirroring routes/livekit.ts.
// ─────────────────────────────────────────────────────────
export function createRoomsRouter(env: Env): Router {
  const router = Router();

  router.post(
    '/:id/join',
    asyncHandler(async (req, res) => {
      const { id } = req.params;
      const { identity } = req.body as { identity?: string };

      const room = MEETING_ROOM_LAYOUT.find((r) => r.id === id);
      if (!room) {
        res.status(404).json({ error: `Unknown room: ${id}` });
        return;
      }
      if (!identity) {
        res.status(400).json({ error: 'identity is required.' });
        return;
      }
      if (isRoomLocked(id)) {
        res.status(403).json({ error: 'This room is locked.' });
        return;
      }

      const roomName = `room-${id}`;
      const livekitToken = await createLivekitToken(env, roomName, identity);
      const payload: RoomJoinResponse = { livekitToken, livekitUrl: env.livekitWsUrl, roomName };
      res.json(payload);
    })
  );

  return router;
}
