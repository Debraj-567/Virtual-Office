// Draws the office floor plan: named team zones with desk furniture, decorative plants, and a
// meeting-room row — giving the map a furnished-office feel instead of a bare grid.
import * as PIXI from 'pixi.js';

import { MAP_WIDTH_PX } from '../lib/constants';

export interface OfficeZone {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: number;
  /** Desks are drawn as table furniture inside the zone, relative to the zone's own x/y. */
  desks: Array<{ x: number; y: number; width: number; height: number }>;
}

export interface MeetingRoomLayout {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

const ZONE_FILL_ALPHA = 0.22;
const ZONE_BORDER_WIDTH = 2;
const ZONE_LABEL_FONT_SIZE = 20;
const ROOM_LABEL_FONT_SIZE = 15;

const DESK_FILL_COLOR = 0xc9a876;
const DESK_BORDER_COLOR = 0x8a6d4b;

const PLANT_POT_COLOR = 0x7c4a2d;
const PLANT_LEAF_COLOR = 0x2f855a;

const ROOM_BORDER_COLOR = 0x475569;
const ROOM_TABLE_COLOR = 0x94a3b8;

export const OFFICE_ZONES: OfficeZone[] = [
  {
    name: 'CEO Office',
    x: MAP_WIDTH_PX / 2 - 150,
    y: 40,
    width: 300,
    height: 200,
    color: 0x7c3aed,
    desks: [{ x: 50, y: 70, width: 200, height: 50 }],
  },
  {
    name: 'Development Team',
    x: 80,
    y: 320,
    width: 600,
    height: 400,
    color: 0x2563eb,
    desks: [
      { x: 40, y: 60, width: 520, height: 55 },
      { x: 40, y: 160, width: 520, height: 55 },
    ],
  },
  {
    name: 'AI Team',
    x: 920,
    y: 320,
    width: 600,
    height: 400,
    color: 0x0d9488,
    desks: [
      { x: 40, y: 60, width: 520, height: 55 },
      { x: 40, y: 160, width: 520, height: 55 },
    ],
  },
];

// Visual-only for now — clicking into a room and actually joining its LiveKit room arrives in
// Section D (Meeting Rooms). This just completes the floor plan's look.
export const MEETING_ROOMS: MeetingRoomLayout[] = [
  { name: 'Meeting Room 1', x: 80, y: 1000, width: 330, height: 160 },
  { name: 'Meeting Room 2', x: 450, y: 1000, width: 330, height: 160 },
  { name: 'Meeting Room 3', x: 820, y: 1000, width: 330, height: 160 },
  { name: 'Board Room', x: 1190, y: 1000, width: 330, height: 160 },
];

const PLANT_POSITIONS: Array<{ x: number; y: number }> = [
  { x: 40, y: 270 },
  { x: 720, y: 270 },
  { x: 880, y: 270 },
  { x: 1560, y: 270 },
  { x: 40, y: 760 },
  { x: 1560, y: 760 },
  { x: 720, y: 900 },
  { x: 880, y: 900 },
];

// ─────────────────────────────────────────────────────────
// drawDesk()
// Purpose: draws one rounded-rectangle desk/table shape, the recurring "furniture" primitive
// used inside every team zone.
// Reusability: pure PixiJS drawing helper, internal to this module.
// ─────────────────────────────────────────────────────────
function drawDesk(x: number, y: number, width: number, height: number): PIXI.Graphics {
  const desk = new PIXI.Graphics();
  desk.beginFill(DESK_FILL_COLOR);
  desk.lineStyle(2, DESK_BORDER_COLOR, 1);
  desk.drawRoundedRect(x, y, width, height, 6);
  desk.endFill();
  return desk;
}

// ─────────────────────────────────────────────────────────
// drawPlant()
// Purpose: draws one small decorative potted-plant icon (pot + foliage clusters).
// Reusability: pure PixiJS drawing helper, internal to this module.
// ─────────────────────────────────────────────────────────
function drawPlant(x: number, y: number): PIXI.Graphics {
  const plant = new PIXI.Graphics();
  plant.beginFill(PLANT_POT_COLOR);
  plant.drawRoundedRect(x - 10, y, 20, 16, 3);
  plant.endFill();

  plant.beginFill(PLANT_LEAF_COLOR);
  plant.drawEllipse(x, y - 8, 16, 12);
  plant.drawEllipse(x - 12, y, 12, 10);
  plant.drawEllipse(x + 12, y, 12, 10);
  plant.endFill();
  return plant;
}

// ─────────────────────────────────────────────────────────
// drawOfficeZones()
// Purpose: draws each named team zone (tinted floor + border + label + desks), scattered plant
// decorations, and the meeting-room row, layered on top of the base tile grid.
// Reusability: pure PixiJS drawing helper — returns a Container the caller adds to the stage;
// OFFICE_ZONES/MEETING_ROOMS are exported separately so other code (e.g. Section D's room-join
// logic) can reuse the same layout without re-deriving pixel positions.
// ─────────────────────────────────────────────────────────
export function drawOfficeZones(): PIXI.Container {
  const layer = new PIXI.Container();

  for (const zone of OFFICE_ZONES) {
    const floor = new PIXI.Graphics();
    floor.beginFill(zone.color, ZONE_FILL_ALPHA);
    floor.lineStyle(ZONE_BORDER_WIDTH, zone.color, 0.9);
    floor.drawRoundedRect(zone.x, zone.y, zone.width, zone.height, 12);
    floor.endFill();
    layer.addChild(floor);

    for (const desk of zone.desks) {
      layer.addChild(drawDesk(zone.x + desk.x, zone.y + desk.y, desk.width, desk.height));
    }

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

  for (const { x, y } of PLANT_POSITIONS) {
    layer.addChild(drawPlant(x, y));
  }

  for (const room of MEETING_ROOMS) {
    const border = new PIXI.Graphics();
    border.lineStyle(2, ROOM_BORDER_COLOR, 1);
    border.drawRect(room.x, room.y, room.width, room.height);
    layer.addChild(border);

    const table = new PIXI.Graphics();
    table.beginFill(ROOM_TABLE_COLOR);
    table.drawRoundedRect(room.x + room.width / 2 - 30, room.y + 40, 60, room.height - 80, 6);
    table.endFill();
    layer.addChild(table);

    const label = new PIXI.Text(room.name, {
      fontSize: ROOM_LABEL_FONT_SIZE,
      fill: 0xcbd5e1,
      fontFamily: 'sans-serif',
      fontWeight: '600',
    });
    label.x = room.x + 10;
    label.y = room.y + 8;
    layer.addChild(label);
  }

  return layer;
}
