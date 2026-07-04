// Holds the local user's identity for this session. Real auth arrives in Section H; until then
// each browser tab gets a stable random guest identity for the duration of the tab's lifetime.
import { create } from 'zustand';

interface UserState {
  userId: string;
  displayName: string;
  setDisplayName: (name: string) => void;
}

// ─────────────────────────────────────────────────────────
// createGuestIdentity()
// Purpose: generates a random userId + friendly display name once per tab.
// Reusability: pure function, safe to call from tests; only called once at module load here.
// ─────────────────────────────────────────────────────────
function createGuestIdentity(): Pick<UserState, 'userId' | 'displayName'> {
  const userId = crypto.randomUUID();
  const displayName = `Guest-${userId.slice(0, 4)}`;
  return { userId, displayName };
}

export const useUserStore = create<UserState>((set) => ({
  ...createGuestIdentity(),
  setDisplayName: (name) => set({ displayName: name }),
}));
