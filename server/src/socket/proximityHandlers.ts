// Runs the periodic proximity tick: computes each connected player's nearest peers and emits
// proximity.enter/proximity.leave events to drive automatic LiveKit connect/disconnect.
import type { Server } from 'socket.io';
import type { ProximityEnterPayload, ProximityLeavePayload } from 'shared/types';

import type { Env } from '../config/env.js';
import { createLivekitToken } from '../services/livekitTokenService.js';
import { computeNearestPeers } from '../services/proximityService.js';

import { getPlayers } from './positionHandlers.js';

// Prototype simplification: one fixed shared LiveKit room for all proximity audio/video, with
// client-side distance-based volume falloff — not per-cluster ephemeral rooms, and no manual
// per-peer subscription capping. Fine at demo scale (<20 users); production still needs the
// nearest-N cap to bound SFU subscription fan-out, see HLD Section 6.1.
const PROXIMITY_ROOM_NAME = 'floor-1-proximity';
const PROXIMITY_RADIUS_PX = 220;
const PROXIMITY_MAX_PEERS = 8;
// Faster than the HLD's illustrative 200ms — shaves perceived connect latency at demo scale,
// where tick cost is negligible (brute-force check over a handful of players, see
// proximityService.ts). Production would tune this against real CPU headroom, not just UX feel.
const PROXIMITY_TICK_MS = 100;

// ─────────────────────────────────────────────────────────
// startProximityTick()
// Purpose: starts the recurring proximity computation over the in-memory position map, diffing
// each player's nearest-peer set tick-over-tick and emitting proximity.enter/leave only on actual
// membership changes (not every tick).
// Reusability: called once from index.ts after the Socket.io server is created; returns a stop
// function for symmetry/testability.
// ─────────────────────────────────────────────────────────
export function startProximityTick(io: Server, env: Env): () => void {
  const previousNearbyIds = new Map<string, Set<string>>();

  const intervalId = setInterval(() => {
    void runProximityTick(io, env, previousNearbyIds);
  }, PROXIMITY_TICK_MS);

  return () => clearInterval(intervalId);
}

async function runProximityTick(
  io: Server,
  env: Env,
  previousNearbyIds: Map<string, Set<string>>
): Promise<void> {
  const players = Array.from(getPlayers().values());

  for (const self of players) {
    try {
      const nearest = computeNearestPeers(self, players, PROXIMITY_RADIUS_PX, PROXIMITY_MAX_PEERS);
      const currentIds = new Set(nearest.map(({ peer }) => peer.userId));
      const previousIds = previousNearbyIds.get(self.userId) ?? new Set<string>();

      const entered = nearest.filter(({ peer }) => !previousIds.has(peer.userId));
      const left = Array.from(previousIds).filter((id) => !currentIds.has(id));

      // Socket.io gives every socket an implicit room named after its own id, so `io.to(userId)`
      // (userId === socket.id, per positionHandlers.ts) targets exactly that one connection.
      for (const { peer, distance } of entered) {
        const payload: ProximityEnterPayload = {
          peerId: peer.userId,
          distance,
          livekitToken: await createLivekitToken(env, PROXIMITY_ROOM_NAME, self.userId),
          livekitUrl: env.livekitWsUrl,
          roomName: PROXIMITY_ROOM_NAME,
        };
        io.to(self.userId).emit('proximity.enter', payload);
      }

      for (const peerId of left) {
        const payload: ProximityLeavePayload = { peerId };
        io.to(self.userId).emit('proximity.leave', payload);
      }

      previousNearbyIds.set(self.userId, currentIds);
    } catch (err) {
      console.error(`[proximityHandlers] tick failed for ${self.userId}`, err);
    }
  }

  // Drop bookkeeping for players who disconnected since the last tick.
  const activeIds = new Set(players.map((p) => p.userId));
  for (const trackedId of previousNearbyIds.keys()) {
    if (!activeIds.has(trackedId)) previousNearbyIds.delete(trackedId);
  }
}
