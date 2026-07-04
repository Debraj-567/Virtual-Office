// Builds a PixiJS display object (photo-style circle + status ring + name label) representing
// one avatar, with helpers for local movement and remote-peer interpolation.
import * as PIXI from 'pixi.js';
import type { Position } from 'shared/types';

import { AVATAR_RADIUS_PX, INTERPOLATION_WINDOW_MS } from '../lib/constants';

const AVATAR_COLOR_PALETTE = [0x38bdf8, 0xf472b6, 0xfacc15, 0x4ade80, 0xa78bfa, 0xfb923c];

// Every avatar shown is, by definition, a live connected socket — this ring is an honest
// "online" indicator, not a placeholder for real presence data (online/away/in-meeting arrives
// in Section F).
const STATUS_RING_COLOR = 0x22c55e;
const STATUS_RING_WIDTH = 3;
const AVATAR_BORDER_COLOR = 0xffffff;

const LABEL_TEXT_COLOR = 0x1e293b;
const LABEL_PILL_COLOR = 0xffffff;
const LABEL_PADDING_X = 6;
const LABEL_PADDING_Y = 2;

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
// Purpose: builds one avatar's PixiJS display object — a colored circle with a white separator
// ring and a green "online" status ring (echoing the profile-photo-with-status-ring look of the
// reference design), plus a name label on a small white pill for legibility against any zone
// tint — and returns a small controller for moving it, either immediately (local player) or via
// interpolation toward the latest received sample (remote peers), satisfying Section B's "no
// visible teleporting" requirement.
// Reusability: pure PixiJS factory with no socket/store coupling — MapCanvas is the only current
// caller, but nothing here prevents reuse in a future minimap or admin view.
// ─────────────────────────────────────────────────────────
export function createAvatarSprite(displayName: string, color: number): AvatarSprite {
  const container = new PIXI.Container();

  // Heading rotation applies only to this inner container (the visual "face" of the avatar) —
  // the label stays upright regardless of movement direction, unlike the outer container which
  // used to be rotated wholesale (making the name spin/flip while moving diagonally).
  const facing = new PIXI.Container();
  container.addChild(facing);

  const ring = new PIXI.Graphics();
  ring.lineStyle(STATUS_RING_WIDTH, STATUS_RING_COLOR, 1);
  ring.drawCircle(0, 0, AVATAR_RADIUS_PX + STATUS_RING_WIDTH + 2);
  facing.addChild(ring);

  const circle = new PIXI.Graphics();
  circle.beginFill(color);
  circle.lineStyle(2, AVATAR_BORDER_COLOR, 1);
  circle.drawCircle(0, 0, AVATAR_RADIUS_PX);
  circle.endFill();
  facing.addChild(circle);

  const labelText = new PIXI.Text(displayName, {
    fontSize: 12,
    fill: LABEL_TEXT_COLOR,
    fontFamily: 'sans-serif',
    fontWeight: '500',
  });
  labelText.anchor.set(0.5, 0);

  const labelPill = new PIXI.Graphics();
  labelPill.beginFill(LABEL_PILL_COLOR, 0.9);
  labelPill.drawRoundedRect(
    -labelText.width / 2 - LABEL_PADDING_X,
    0,
    labelText.width + LABEL_PADDING_X * 2,
    labelText.height + LABEL_PADDING_Y * 2,
    6
  );
  labelPill.endFill();
  labelPill.y = AVATAR_RADIUS_PX + STATUS_RING_WIDTH + 6;
  container.addChild(labelPill);

  labelText.y = labelPill.y + LABEL_PADDING_Y;
  container.addChild(labelText);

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
    facing.rotation = pos.heading;
  }

  function setInterpolationTarget(pos: Position): void {
    from = { x: container.x, y: container.y, heading: facing.rotation };
    to = pos;
    elapsedMs = 0;
  }

  function tick(deltaMs: number): void {
    if (elapsedMs >= INTERPOLATION_WINDOW_MS) return;
    elapsedMs = Math.min(elapsedMs + deltaMs, INTERPOLATION_WINDOW_MS);
    const t = elapsedMs / INTERPOLATION_WINDOW_MS;
    container.x = from.x + (to.x - from.x) * t;
    container.y = from.y + (to.y - from.y) * t;
    facing.rotation = from.heading + (to.heading - from.heading) * t;
  }

  return { container, setImmediatePosition, setInterpolationTarget, tick };
}
