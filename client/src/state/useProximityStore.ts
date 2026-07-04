// Tracks live position data and active proximity-call state — the shared read/write surface
// between MapCanvas (writes positions every tick) and useProximity/ProximityMediaLayer (read
// positions to drive LiveKit connect/disconnect, volume falloff, and media-tile placement).
import { create } from 'zustand';
import type { RemoteVideoTrack } from 'livekit-client';
import type { Position } from 'shared/types';

export interface NearbyPeerInfo {
  distance: number;
  hasAudio: boolean;
  videoTrack?: RemoteVideoTrack;
  /** Mirrors LiveKit's real active-speaker signal (RoomEvent.ActiveSpeakersChanged) — not a
   *  fabricated animation, see hooks/useProximity.ts. */
  isSpeaking: boolean;
}

interface ProximityState {
  localPosition: Position;
  peerPositions: Record<string, Position>;
  nearbyPeers: Record<string, NearbyPeerInfo>;
  /** Whether LiveKit reports the local participant as an active speaker (see useProximity.ts). */
  localIsSpeaking: boolean;
  /** True while the local user has explicitly joined a meeting room (see useMeetingRoom.ts) —
   *  useProximity checks this and suppresses ambient proximity auto-join/connect while true, so
   *  a user in an explicit meeting call isn't also pulled into the ambient proximity room. */
  meetingRoomActive: boolean;
  setLocalPosition: (pos: Position) => void;
  setPeerPosition: (userId: string, pos: Position) => void;
  removePeerPosition: (userId: string) => void;
  setNearbyPeer: (userId: string, info: Partial<NearbyPeerInfo>) => void;
  removeNearbyPeer: (userId: string) => void;
  clearNearbyPeers: () => void;
  setLocalIsSpeaking: (isSpeaking: boolean) => void;
  setMeetingRoomActive: (active: boolean) => void;
}

export const useProximityStore = create<ProximityState>((set) => ({
  localPosition: { x: 0, y: 0, heading: 0 },
  peerPositions: {},
  nearbyPeers: {},
  localIsSpeaking: false,
  meetingRoomActive: false,

  setLocalPosition: (pos) => set({ localPosition: pos }),

  setPeerPosition: (userId, pos) =>
    set((s) => ({ peerPositions: { ...s.peerPositions, [userId]: pos } })),

  removePeerPosition: (userId) =>
    set((s) => {
      const next = { ...s.peerPositions };
      delete next[userId];
      return { peerPositions: next };
    }),

  setNearbyPeer: (userId, info) =>
    set((s) => {
      const existing = s.nearbyPeers[userId] ?? { distance: 0, hasAudio: false, isSpeaking: false };
      return {
        nearbyPeers: { ...s.nearbyPeers, [userId]: { ...existing, ...info } },
      };
    }),

  removeNearbyPeer: (userId) =>
    set((s) => {
      const next = { ...s.nearbyPeers };
      delete next[userId];
      return { nearbyPeers: next };
    }),

  setLocalIsSpeaking: (isSpeaking) => set({ localIsSpeaking: isSpeaking }),

  setMeetingRoomActive: (active) => set({ meetingRoomActive: active }),

  clearNearbyPeers: () => set({ nearbyPeers: {} }),
}));
