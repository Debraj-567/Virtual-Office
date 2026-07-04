// Drives explicit meeting-room join/leave (Section D) and lock toggling. Joining suppresses
// ambient proximity (see useProximity.ts's meetingRoomActive check) so a user isn't pulled into
// two audio rooms at once.
import { useEffect, useRef } from 'react';
import { Room } from 'livekit-client';
import type {
  RoomJoinResponse,
  RoomLockChangedPayload,
  RoomLockStatesPayload,
  RoomToggleLockPayload,
} from 'shared/types';

import { joinLivekitRoom } from '../lib/livekitClient';
import { socket } from '../lib/socket';
import { useMeetingRoomStore } from '../state/useMeetingRoomStore';
import { useProximityStore } from '../state/useProximityStore';

const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? 'http://localhost:4000';

interface UseMeetingRoomResult {
  joinRoom: (roomId: string) => Promise<void>;
  leaveRoom: () => void;
  toggleLock: (roomId: string) => void;
}

// ─────────────────────────────────────────────────────────
// useMeetingRoom()
// Purpose: joins/leaves a named meeting room's dedicated LiveKit room via POST
// /api/rooms/:id/join (independent of proximity/spatial position, per Section D), and toggles
// each room's lock state via Socket.io.
// Reusability: side-effect-owning hook, mount once (e.g. from OfficePage) — owns a single
// LiveKit Room connection for whichever meeting room is currently joined.
// ─────────────────────────────────────────────────────────
export function useMeetingRoom(): UseMeetingRoomResult {
  const roomRef = useRef<Room | null>(null);

  useEffect(() => {
    function handleLockStates(states: RoomLockStatesPayload) {
      const asRecord = Object.fromEntries(states.map((s) => [s.roomId, s.locked]));
      useMeetingRoomStore.getState().setLockStates(asRecord);
    }

    function handleLockChanged({ roomId, locked }: RoomLockChangedPayload) {
      useMeetingRoomStore.getState().setRoomLocked(roomId, locked);
    }

    socket.on('room.lockStates', handleLockStates);
    socket.on('room.lockChanged', handleLockChanged);

    return () => {
      socket.off('room.lockStates', handleLockStates);
      socket.off('room.lockChanged', handleLockChanged);
      roomRef.current?.disconnect();
      roomRef.current = null;
    };
  }, []);

  async function joinRoom(roomId: string): Promise<void> {
    const identity = socket.id;
    if (!identity) return;

    useMeetingRoomStore.getState().setJoinError(null);
    try {
      const res = await fetch(`${SERVER_URL}/api/rooms/${roomId}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identity }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        useMeetingRoomStore.getState().setJoinError(body?.error ?? 'Failed to join room.');
        return;
      }
      const { livekitToken, livekitUrl } = (await res.json()) as RoomJoinResponse;

      // Suppress ambient proximity before connecting, so useProximity drops its own room first.
      useProximityStore.getState().setMeetingRoomActive(true);

      roomRef.current?.disconnect();
      roomRef.current = await joinLivekitRoom(livekitUrl, livekitToken);
      useMeetingRoomStore.getState().setActiveRoomId(roomId);
    } catch (err) {
      console.error('[useMeetingRoom] failed to join room', err);
      useMeetingRoomStore.getState().setJoinError('Failed to join room.');
      useProximityStore.getState().setMeetingRoomActive(false);
    }
  }

  function leaveRoom(): void {
    roomRef.current?.disconnect();
    roomRef.current = null;
    useMeetingRoomStore.getState().setActiveRoomId(null);
    useProximityStore.getState().setMeetingRoomActive(false);
  }

  function toggleLock(roomId: string): void {
    const payload: RoomToggleLockPayload = { roomId };
    socket.emit('room.toggleLock', payload);
  }

  return { joinRoom, leaveRoom, toggleLock };
}
