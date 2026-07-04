// Builds a PixiJS display object (circle + name label) representing one avatar, with helpers for
// local movement and remote-peer interpolation.
import * as PIXI from 'pixi.js';
import type { Position } from 'shared/types';

import { AVATAR_RADIUS_PX, INTERPOLATION_WINDOW_MS } from '../lib/constants';

const AVATAR_COLOR_PALETTE = [0x38bdf8, 0xf472b6, 0xfacc15, 0x4ade80, 0xa78bfa, 0xfb923c];

export interface AvatarSprite {
  container: PIXI.Container;
  setImmediatePosition(pos: Position): void;
  setInterpolationTarget(pos: Position): void;
  tick(deltaMs: number): void;
}

// ─────────────────────────────────────────────────────────
// pickAvatarColor()
// Purpose: deterministically maps a userId to one of a small fixed color palette, so the same
// peer keeps a stable color across renders without any server-assigned color field.
// Reusability: pure function, no PixiJS dependency — usable anywhere a stable per-user color is
// needed (e.g. presence dots in Section F).
// ─────────────────────────────────────────────────────────
export function pickAvatarColor(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_COLOR_PALETTE[hash % AVATAR_COLOR_PALETTE.length];
}

// ─────────────────────────────────────────────────────────
// createAvatarSprite()
// Purpose: builds one avatar's PixiJS display object and returns a small controller for moving
// it — either immediately (local player) or via interpolation toward the latest received sample
// (remote peers), satisfying Section B's "no visible teleporting" requirement.
// Reusability: pure PixiJS factory with no socket/store coupling — MapCanvas is the only current
// caller, but nothing here prevents reuse in a future minimap or admin view.
// ─────────────────────────────────────────────────────────
export function createAvatarSprite(displayName: string, color: number): AvatarSprite {
  const container = new PIXI.Container();

  const circle = new PIXI.Graphics();
  circle.beginFill(color);
  circle.drawCircle(0, 0, AVATAR_RADIUS_PX);
  circle.endFill();
  container.addChild(circle);

  const label = new PIXI.Text(displayName, {
    fontSize: 12,
    fill: 0xffffff,
    fontFamily: 'sans-serif',
  });
  label.anchor.set(0.5, 0);
  label.y = AVATAR_RADIUS_PX + 4;
  container.addChild(label);

  // Interpolation state: the sprite eases from `from` to `to` over INTERPOLATION_WINDOW_MS
  // rather than snapping to each new network sample.
  let from: Position = { x: 0, y: 0, heading: 0 };
  let to: Position = { x: 0, y: 0, heading: 0 };
  let elapsedMs = INTERPOLATION_WINDOW_MS;

  function setImmediatePosition(pos: Position): void {
    from = pos;
    to = pos;
    elapsedMs = INTERPOLATION_WINDOW_MS;
    container.x = pos.x;
    container.y = pos.y;
    container.rotation = pos.heading;
  }

  function setInterpolationTarget(pos: Position): void {
    from = { x: container.x, y: container.y, heading: container.rotation };
    to = pos;
    elapsedMs = 0;
  }

  function tick(deltaMs: number): void {
    if (elapsedMs >= INTERPOLATION_WINDOW_MS) return;
    elapsedMs = Math.min(elapsedMs + deltaMs, INTERPOLATION_WINDOW_MS);
    const t = elapsedMs / INTERPOLATION_WINDOW_MS;
    container.x = from.x + (to.x - from.x) * t;
    container.y = from.y + (to.y - from.y) * t;
    container.rotation = from.heading + (to.heading - from.heading) * t;
  }

  return { container, setImmediatePosition, setInterpolationTarget, tick };
}
