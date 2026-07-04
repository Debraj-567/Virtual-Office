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
}

interface ProximityState {
  localPosition: Position;
  peerPositions: Record<string, Position>;
  nearbyPeers: Record<string, NearbyPeerInfo>;
  setLocalPosition: (pos: Position) => void;
  setPeerPosition: (userId: string, pos: Position) => void;
  removePeerPosition: (userId: string) => void;
  setNearbyPeer: (userId: string, info: Partial<NearbyPeerInfo>) => void;
  removeNearbyPeer: (userId: string) => void;
  clearNearbyPeers: () => void;
}

export const useProximityStore = create<ProximityState>((set) => ({
  localPosition: { x: 0, y: 0, heading: 0 },
  peerPositions: {},
  nearbyPeers: {},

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
      const existing = s.nearbyPeers[userId] ?? { distance: 0, hasAudio: false };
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

  clearNearbyPeers: () => set({ nearbyPeers: {} }),
}));
