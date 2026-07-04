// Renders the office floor map: a furnished office floor plan plus one avatar sprite per
// connected player, driven by WASD/arrow-key input and Socket.io position relay.
import { useEffect, useRef } from 'react';
import * as PIXI from 'pixi.js';
import type {
  IdentifyPayload,
  PeerInitPayload,
  PeerLeftPayload,
  PeerPositionPayload,
  PlayerState,
  PositionUpdatePayload,
} from 'shared/types';

import {
  MAP_HEIGHT_PX,
  MAP_WIDTH_PX,
  PLAYER_SPEED_PX_PER_SEC,
  POSITION_SEND_INTERVAL_MS,
} from '../lib/constants';
import { socket } from '../lib/socket';
import { useProximityStore } from '../state/useProximityStore';
import { useUserStore } from '../state/useUserStore';
import { useKeyboardControls } from '../hooks/useKeyboardControls';

import { createAvatarSprite, pickAvatarColor, type AvatarSprite } from './avatarSprite';
import { drawOfficeZones } from './officeZones';

// Flat neutral floor color (matches the app's --surface token) — no visible tile grid, per the
// "should not feel like a game" design direction. Room "cards" (drawOfficeZones) provide all the
// visual structure the floor needs.
const FLOOR_COLOR = 0xf6f8fb;

// ─────────────────────────────────────────────────────────
// drawFloorBackground()
// Purpose: fills the map with a flat neutral floor color beneath the room cards.
// Reusability: pure PixiJS drawing helper, only called once per Application instance.
// ─────────────────────────────────────────────────────────
function drawFloorBackground(): PIXI.Graphics {
  const floor = new PIXI.Graphics();
  floor.beginFill(FLOOR_COLOR);
  floor.drawRect(0, 0, MAP_WIDTH_PX, MAP_HEIGHT_PX);
  floor.endFill();
  return floor;
}

// ─────────────────────────────────────────────────────────
// MapCanvas()
// Purpose: bootstraps the PixiJS Application, owns the local player's movement loop, and
// mirrors peer avatars from Socket.io position events.
// Reusability: single top-level canvas component for OfficePage — not designed to be mounted
// more than once at a time (owns the shared `socket` instance's position listeners).
// ─────────────────────────────────────────────────────────
export function MapCanvas() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { userId, displayName } = useUserStore();
  const input = useKeyboardControls();

  useEffect(() => {
    const app = new PIXI.Application({
      width: MAP_WIDTH_PX,
      height: MAP_HEIGHT_PX,
      backgroundColor: FLOOR_COLOR,
      antialias: true,
    });
    containerRef.current?.appendChild(app.view as unknown as HTMLCanvasElement);
    app.stage.addChild(drawFloorBackground());
    app.stage.addChild(drawOfficeZones());

    // Tell the server our real display name once at mount (before any movement), so our very
    // first position broadcast already carries it — see server/src/socket/positionHandlers.ts.
    const identifyPayload: IdentifyPayload = { displayName };
    socket.emit('identify', identifyPayload);

    const localSprite = createAvatarSprite(displayName, pickAvatarColor(userId));
    app.stage.addChild(localSprite.container);

    const localPos = { x: MAP_WIDTH_PX / 2, y: MAP_HEIGHT_PX / 2, heading: 0 };
    localSprite.setImmediatePosition(localPos);
    useProximityStore.getState().setLocalPosition({ ...localPos });

    let seq = 0;
    let msSinceLastEmit = Number.POSITIVE_INFINITY;
    let wasMoving = false;

    const peerSprites = new Map<string, AvatarSprite>();

    // Creates a peer's sprite lazily on first sighting, whether via peer.init or peer.position.
    function getOrCreatePeerSprite(peer: PlayerState): AvatarSprite {
      let sprite = peerSprites.get(peer.userId);
      if (!sprite) {
        sprite = createAvatarSprite(peer.displayName, pickAvatarColor(peer.userId));
        app.stage.addChild(sprite.container);
        peerSprites.set(peer.userId, sprite);
      }
      return sprite;
    }

    function handlePeerInit(peers: PeerInitPayload) {
      for (const peer of peers) {
        getOrCreatePeerSprite(peer).setImmediatePosition(peer);
        useProximityStore.getState().setPeerPosition(peer.userId, peer);
      }
    }

    function handlePeerPosition(peer: PeerPositionPayload) {
      getOrCreatePeerSprite(peer).setInterpolationTarget(peer);
      useProximityStore.getState().setPeerPosition(peer.userId, peer);
    }

    function handlePeerLeft({ userId: leftUserId }: PeerLeftPayload) {
      const sprite = peerSprites.get(leftUserId);
      if (sprite) {
        app.stage.removeChild(sprite.container);
        peerSprites.delete(leftUserId);
      }
      useProximityStore.getState().removePeerPosition(leftUserId);
      useProximityStore.getState().removeNearbyPeer(leftUserId);
    }

    socket.on('peer.init', handlePeerInit);
    socket.on('peer.position', handlePeerPosition);
    socket.on('peer.left', handlePeerLeft);

    // Local movement + network emit loop, driven by PixiJS's shared ticker.
    const handleTick = () => {
      const deltaMs = app.ticker.deltaMS;

      // Resolve WASD/arrow input into a normalized direction vector.
      let dx = (input.current.right ? 1 : 0) - (input.current.left ? 1 : 0);
      let dy = (input.current.down ? 1 : 0) - (input.current.up ? 1 : 0);
      const isMoving = dx !== 0 || dy !== 0;

      if (isMoving) {
        const length = Math.hypot(dx, dy);
        dx /= length;
        dy /= length;
        const distance = PLAYER_SPEED_PX_PER_SEC * (deltaMs / 1000);

        localPos.x = Math.min(Math.max(localPos.x + dx * distance, 0), MAP_WIDTH_PX);
        localPos.y = Math.min(Math.max(localPos.y + dy * distance, 0), MAP_HEIGHT_PX);
        localPos.heading = Math.atan2(dy, dx);
        localSprite.setImmediatePosition(localPos);
        useProximityStore.getState().setLocalPosition({ ...localPos });
      }

      // Emit at ~15-20Hz only while moving (per Section B), plus one final update on stop so
      // peers land exactly on the resting position instead of lagging the interpolation window.
      msSinceLastEmit += deltaMs;
      const justStopped = wasMoving && !isMoving;
      if (isMoving && msSinceLastEmit >= POSITION_SEND_INTERVAL_MS) {
        msSinceLastEmit = 0;
        const payload: PositionUpdatePayload = { ...localPos, seq: seq++, ts: Date.now() };
        socket.emit('position.update', payload);
      } else if (justStopped) {
        const payload: PositionUpdatePayload = { ...localPos, seq: seq++, ts: Date.now() };
        socket.emit('position.update', payload);
      }
      wasMoving = isMoving;

      // Reflect LiveKit's real active-speaker signal (see useProximity.ts) as a pulsing ring.
      // tick() also drives the hover-scale animation, so it must run for the local sprite too,
      // even though its position is set immediately rather than interpolated.
      const proximityState = useProximityStore.getState();
      localSprite.setSpeaking(proximityState.localIsSpeaking);
      localSprite.tick(deltaMs);
      for (const [peerId, sprite] of peerSprites) {
        sprite.setSpeaking(proximityState.nearbyPeers[peerId]?.isSpeaking ?? false);
        sprite.tick(deltaMs);
      }
    };
    app.ticker.add(handleTick);

    return () => {
      app.ticker.remove(handleTick);
      socket.off('peer.init', handlePeerInit);
      socket.off('peer.position', handlePeerPosition);
      socket.off('peer.left', handlePeerLeft);
      app.destroy(true, { children: true });
    };
  }, [userId, displayName, input]);

  return (
    <div ref={containerRef} className="overflow-hidden rounded-2xl border border-border shadow-card" />
  );
}
