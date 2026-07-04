// Tracks meeting-room join state and lock states — the shared read/write surface between
// useMeetingRoom (writes) and MeetingRoomOverlay (reads, to render Join/Leave/Locked per room).
import { create } from 'zustand';

interface MeetingRoomState {
  /** The room id the local user has explicitly joined, or null if not in any meeting room. */
  activeRoomId: string | null;
  lockedRooms: Record<string, boolean>;
  joinError: string | null;
  setActiveRoomId: (id: string | null) => void;
  setRoomLocked: (roomId: string, locked: boolean) => void;
  setLockStates: (states: Record<string, boolean>) => void;
  setJoinError: (message: string | null) => void;
}

export const useMeetingRoomStore = create<MeetingRoomState>((set) => ({
  activeRoomId: null,
  lockedRooms: {},
  joinError: null,

  setActiveRoomId: (id) => set({ activeRoomId: id }),

  setRoomLocked: (roomId, locked) =>
    set((s) => ({ lockedRooms: { ...s.lockedRooms, [roomId]: locked } })),

  setLockStates: (states) => set({ lockedRooms: states }),

  setJoinError: (message) => set({ joinError: message }),
}));
