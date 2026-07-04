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
  await room.localParticipant.setMicrophoneEnabled(true);

  // Camera is optional (HLD Section 1.3: ~60% of users keep it on) — degrade to audio-only
  // rather than failing the whole join if no camera is available/permitted.
  try {
    await room.localParticipant.setCameraEnabled(true);
  } catch (err) {
    console.error('[livekitClient] camera unavailable, continuing audio-only', err);
  }

  return room;
}
