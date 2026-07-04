// Pure distance/nearest-N logic for proximity-based audio/video — no I/O, unit-testable.
import type { PlayerState } from 'shared/types';

export interface NearbyPeer {
  peer: PlayerState;
  distance: number;
}

// ─────────────────────────────────────────────────────────
// computeNearestPeers()
// Purpose: given the current user's position and the full list of connected peers, returns the
// nearest N peers within the proximity radius, sorted by distance ascending.
// Reusability: pure function, no I/O or side effects — safe to call from both the server
// (authoritative check) and the client (local prediction/UI), and safe to unit test in isolation.
// ─────────────────────────────────────────────────────────
export function computeNearestPeers(
  self: PlayerState,
  peers: PlayerState[],
  radiusPx: number,
  maxPeers: number
): NearbyPeer[] {
  // Filter to peers within the raw proximity radius before ranking.
  const withinRadius = peers
    .filter((peer) => peer.userId !== self.userId)
    .map((peer) => ({ peer, distance: Math.hypot(peer.x - self.x, peer.y - self.y) }))
    .filter(({ distance }) => distance <= radiusPx);

  // Rank by distance and cap at maxPeers so per-user media cost stays bounded.
  // Prototype simplification: brute-force O(n²) check across all connected players every tick —
  // fine below ~20 concurrent users. Production version uses a spatial grid, see HLD Section 6.1.
  return withinRadius.sort((a, b) => a.distance - b.distance).slice(0, maxPeers);
}
