// REST route for issuing LiveKit access tokens.
import { Router } from 'express';

import type { Env } from '../config/env.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { createLivekitToken } from '../services/livekitTokenService.js';

// ─────────────────────────────────────────────────────────
// createLivekitRouter()
// Purpose: exposes POST /api/livekit/token, issuing a short-lived LiveKit token for a given room
// + identity. Used by both proximity auto-join (Section C) and meeting-room join (Section D).
// Reusability: factory takes the already-validated env so it isn't re-read per request; the
// resulting router is generic enough to serve any future "join this LiveKit room" flow.
// ─────────────────────────────────────────────────────────
export function createLivekitRouter(env: Env): Router {
  const router = Router();

  router.post(
    '/token',
    asyncHandler(async (req, res) => {
      const { roomName, identity } = req.body as { roomName?: string; identity?: string };
      if (!roomName || !identity) {
        res.status(400).json({ error: 'roomName and identity are required.' });
        return;
      }
      const token = await createLivekitToken(env, roomName, identity);
      res.json({ token, livekitUrl: env.livekitWsUrl });
    })
  );

  return router;
}
