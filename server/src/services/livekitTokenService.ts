// Issues short-lived LiveKit access tokens. The server is the only thing that holds the LiveKit
// API secret — clients only ever receive a signed, room/identity-scoped JWT.
import { AccessToken } from 'livekit-server-sdk';

import type { Env } from '../config/env.js';

const TOKEN_TTL_SECONDS = 10 * 60;

// ─────────────────────────────────────────────────────────
// createLivekitToken()
// Purpose: creates a signed LiveKit JWT scoped to one room + one participant identity, valid for
// a short TTL — used for both proximity rooms (Section C) and meeting rooms (Section D).
// Reusability: pure wrapper around livekit-server-sdk with no route/socket coupling — callable
// from any route or socket handler that needs to admit a participant into a LiveKit room. Takes
// the already-validated env object rather than calling loadEnv() itself, since env validation is
// meant to happen once at startup, not per call.
// ─────────────────────────────────────────────────────────
export async function createLivekitToken(
  env: Pick<Env, 'livekitApiKey' | 'livekitApiSecret'>,
  roomName: string,
  identity: string
): Promise<string> {
  const token = new AccessToken(env.livekitApiKey, env.livekitApiSecret, {
    identity,
    ttl: TOKEN_TTL_SECONDS,
  });
  token.addGrant({ roomJoin: true, room: roomName, canPublish: true, canSubscribe: true });
  return token.toJwt();
}
