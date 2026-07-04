// Thin wrapper around livekit-client's Room connection lifecycle, shared by every feature that
// joins a LiveKit room.
import { Room } from 'livekit-client';

// ─────────────────────────────────────────────────────────
// joinLivekitRoom()
// Purpose: connects a new Room instance to the given LiveKit server + token and publishes the
// local microphone.
// Reusability: generic connect helper with no opinion on how the token was issued — used by
// useProximity (token arrives via the proximity.enter socket event, Section C) and will be reused
// by the meeting-room join flow (token arrives via POST /api/rooms/:id/join, Section D).
// ─────────────────────────────────────────────────────────
export async function joinLivekitRoom(livekitUrl: string, token: string): Promise<Room> {
  const room = new Room();
  await room.connect(livekitUrl, token);

  // Acquire mic + camera concurrently rather than sequentially — each involves a separate
  // getUserMedia + track-publish round trip, so awaiting them one after another roughly doubles
  // the time before the caller is actually heard/seen. Camera is optional (HLD Section 1.3: ~60%
  // of users keep it on) — degrade to audio-only rather than failing the whole join.
  const [, cameraResult] = await Promise.allSettled([
    room.localParticipant.setMicrophoneEnabled(true),
    room.localParticipant.setCameraEnabled(true),
  ]);
  if (cameraResult.status === 'rejected') {
    console.error('[livekitClient] camera unavailable, continuing audio-only', cameraResult.reason);
  }

  return room;
}
