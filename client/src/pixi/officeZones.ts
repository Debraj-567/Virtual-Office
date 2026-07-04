// Defines named office zones (CEO office, team areas) drawn on the map background, giving the
// floor plan a "real office" feel instead of a bare grid.
import * as PIXI from 'pixi.js';

import { MAP_WIDTH_PX } from '../lib/constants';

export interface OfficeZone {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: number;
}

const ZONE_FILL_ALPHA = 0.22;
const ZONE_BORDER_WIDTH = 2;
const ZONE_LABEL_FONT_SIZE = 20;

export const OFFICE_ZONES: OfficeZone[] = [
  {
    name: 'CEO Office',
    x: MAP_WIDTH_PX / 2 - 150,
    y: 40,
    width: 300,
    height: 200,
    color: 0x7c3aed,
  },
  { name: 'Development Team', x: 80, y: 320, width: 600, height: 400, color: 0x2563eb },
  { name: 'AI Team', x: 920, y: 320, width: 600, height: 400, color: 0x0d9488 },
];

// ─────────────────────────────────────────────────────────
// drawOfficeZones()
// Purpose: draws each named office zone as a tinted, bordered rounded rectangle with a label,
// layered on top of the base tile grid, so the floor reads as distinct rooms rather than a bare
// grid.
// Reusability: pure PixiJS drawing helper — returns a Container the caller adds to the stage;
// OFFICE_ZONES is exported separately so other code (e.g. a future minimap or meeting-room
// zones in Section D) can reuse the same layout without re-deriving pixel positions.
// ─────────────────────────────────────────────────────────
export function drawOfficeZones(): PIXI.Container {
  const layer = new PIXI.Container();

  for (const zone of OFFICE_ZONES) {
    const rect = new PIXI.Graphics();
    rect.beginFill(zone.color, ZONE_FILL_ALPHA);
    rect.lineStyle(ZONE_BORDER_WIDTH, zone.color, 0.9);
    rect.drawRoundedRect(zone.x, zone.y, zone.width, zone.height, 12);
    rect.endFill();
    layer.addChild(rect);

    const label = new PIXI.Text(zone.name, {
      fontSize: ZONE_LABEL_FONT_SIZE,
      fill: 0xffffff,
      fontFamily: 'sans-serif',
      fontWeight: '600',
    });
    label.x = zone.x + 12;
    label.y = zone.y + 8;
    layer.addChild(label);
  }

  return layer;
}
