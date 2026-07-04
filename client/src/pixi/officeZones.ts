// Draws the office floor plan: white "room card" zones (CEO office, team rooms, open workspace,
// kitchen, lounge, private offices) plus a meeting-room row, each furnished with desks, chairs,
// sofas, shelves, or a coffee counter — a premium SaaS floor plan rather than colored rectangles
// or a bare grid.
import * as PIXI from 'pixi.js';
import { MEETING_ROOM_LAYOUT } from 'shared/types';

import { MAP_WIDTH_PX } from '../lib/constants';

type RoomKind = 'team' | 'privateOffice' | 'openWorkspace' | 'kitchen' | 'lounge';

export interface OfficeZone {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  kind: RoomKind;
  /** Small color tab identifying a team room; omitted for shared/amenity rooms. */
  accentColor?: number;
  /** Desks are table furniture inside the zone, relative to the zone's own x/y — used by 'team'
   *  and 'privateOffice' kinds. */
  desks?: Array<{ x: number; y: number; width: number; height: number; chairCount?: number }>;
}

// ── Design tokens (mirrors tailwind.config.ts's palette) ───────────────────────────────────
const ROOM_FILL_COLOR = 0xffffff;
const ROOM_BORDER_COLOR = 0xe7eaf2;
const ROOM_RADIUS = 16;
const SHADOW_COLOR = 0x111827;
const SHADOW_ALPHA = 0.08;
const LABEL_COLOR = 0x6b7280;
const ZONE_LABEL_FONT_SIZE = 14;
const ROOM_LABEL_FONT_SIZE = 13;

const DESK_FILL_COLOR = 0xeef2f7;
const DESK_BORDER_COLOR = 0xd7deea;
const CHAIR_COLOR = 0xcbd5e1;

const SOFA_FILL_COLOR = 0xe4ddd0;
const SOFA_BORDER_COLOR = 0xcfc3ae;
const TABLE_FILL_COLOR = 0xd9d2c7;
const SHELF_FILL_COLOR = 0xf1ede6;
const SHELF_BORDER_COLOR = 0xd7d0c4;
const COUNTER_FILL_COLOR = 0xe2e8f0;
const COUNTER_BORDER_COLOR = 0xcbd5e1;

const PLANT_POT_COLOR = 0xb08968;
const PLANT_LEAF_COLOR = 0x7fb069;

export const OFFICE_ZONES: OfficeZone[] = [
  {
    name: 'CEO Office',
    x: MAP_WIDTH_PX / 2 - 150,
    y: 40,
    width: 300,
    height: 200,
    kind: 'team',
    accentColor: 0x7c3aed,
    desks: [{ x: 50, y: 80, width: 200, height: 50, chairCount: 2 }],
  },
  {
    name: 'Private Office',
    x: 460,
    y: 40,
    width: 170,
    height: 120,
    kind: 'privateOffice',
    desks: [{ x: 35, y: 45, width: 100, height: 40, chairCount: 1 }],
  },
  {
    name: 'Private Office',
    x: 970,
    y: 40,
    width: 170,
    height: 120,
    kind: 'privateOffice',
    desks: [{ x: 35, y: 45, width: 100, height: 40, chairCount: 1 }],
  },
  {
    name: 'Development Team',
    x: 80,
    y: 320,
    width: 600,
    height: 400,
    kind: 'team',
    accentColor: 0x2563eb,
    desks: [
      { x: 40, y: 60, width: 520, height: 55, chairCount: 5 },
      { x: 40, y: 160, width: 520, height: 55, chairCount: 5 },
    ],
  },
  {
    name: 'AI Team',
    x: 920,
    y: 320,
    width: 600,
    height: 400,
    kind: 'team',
    accentColor: 0x0d9488,
    desks: [
      { x: 40, y: 60, width: 520, height: 55, chairCount: 5 },
      { x: 40, y: 160, width: 520, height: 55, chairCount: 5 },
    ],
  },
  { name: 'Kitchen', x: 80, y: 740, width: 280, height: 220, kind: 'kitchen' },
  { name: 'Open Workspace', x: 560, y: 740, width: 480, height: 220, kind: 'openWorkspace' },
  { name: 'Lounge', x: 1240, y: 740, width: 280, height: 220, kind: 'lounge' },
];

const PLANT_POSITIONS: Array<{ x: number; y: number }> = [
  { x: 40, y: 270 },
  { x: 720, y: 270 },
  { x: 880, y: 270 },
  { x: 1560, y: 270 },
  { x: 400, y: 850 },
  { x: 1120, y: 850 },
];

// ─────────────────────────────────────────────────────────
// drawRoomCard()
// Purpose: draws one room's soft-shadowed white "card" — the base every room type (team rooms,
// amenity rooms, meeting rooms) is built on, replacing flat colored rectangles per the premium
// SaaS design system.
// Reusability: pure PixiJS drawing helper, internal to this module.
// ─────────────────────────────────────────────────────────
function drawRoomCard(x: number, y: number, width: number, height: number): PIXI.Container {
  const group = new PIXI.Container();

  const shadow = new PIXI.Graphics();
  shadow.beginFill(SHADOW_COLOR, SHADOW_ALPHA);
  shadow.drawRoundedRect(x, y + 3, width, height, ROOM_RADIUS);
  shadow.endFill();
  shadow.filters = [new PIXI.BlurFilter(5)];
  group.addChild(shadow);

  const card = new PIXI.Graphics();
  card.beginFill(ROOM_FILL_COLOR);
  card.lineStyle(1.5, ROOM_BORDER_COLOR, 1);
  card.drawRoundedRect(x, y, width, height, ROOM_RADIUS);
  card.endFill();
  group.addChild(card);

  return group;
}

// ─────────────────────────────────────────────────────────
// drawZoneLabel()
// Purpose: draws a small centered gray caption beneath a room, matching the light-office
// reference's understated room-name style (as opposed to a bold colored title bar).
// Reusability: pure PixiJS drawing helper, internal to this module.
// ─────────────────────────────────────────────────────────
function drawZoneLabel(text: string, centerX: number, bottomY: number, fontSize: number): PIXI.Text {
  const label = new PIXI.Text(text, {
    fontSize,
    fill: LABEL_COLOR,
    fontFamily: 'Inter, sans-serif',
    fontWeight: '500',
  });
  label.anchor.set(0.5, 1);
  label.x = centerX;
  label.y = bottomY;
  return label;
}

// ─────────────────────────────────────────────────────────
// drawAccentTag()
// Purpose: draws a small colored rounded tab in a room's top-left corner — the only remaining
// "team color" cue now that rooms are white cards rather than tinted rectangles.
// Reusability: pure PixiJS drawing helper, internal to this module.
// ─────────────────────────────────────────────────────────
function drawAccentTag(x: number, y: number, color: number): PIXI.Graphics {
  const tag = new PIXI.Graphics();
  tag.beginFill(color);
  tag.drawRoundedRect(x + 14, y + 14, 28, 6, 3);
  tag.endFill();
  return tag;
}

function drawDesk(x: number, y: number, width: number, height: number): PIXI.Graphics {
  const desk = new PIXI.Graphics();
  desk.beginFill(DESK_FILL_COLOR);
  desk.lineStyle(1.5, DESK_BORDER_COLOR, 1);
  desk.drawRoundedRect(x, y, width, height, 6);
  desk.endFill();
  return desk;
}

function drawChair(x: number, y: number): PIXI.Graphics {
  const chair = new PIXI.Graphics();
  chair.beginFill(CHAIR_COLOR);
  chair.drawCircle(x, y, 7);
  chair.endFill();
  return chair;
}

// ─────────────────────────────────────────────────────────
// drawDeskWithChairs()
// Purpose: draws one desk plus evenly-spaced chairs along its lower edge — the recurring
// "assigned seating" furniture cluster used by team/private-office rooms.
// Reusability: pure PixiJS drawing helper, internal to this module.
// ─────────────────────────────────────────────────────────
function drawDeskWithChairs(
  x: number,
  y: number,
  width: number,
  height: number,
  chairCount: number
): PIXI.Container {
  const group = new PIXI.Container();
  group.addChild(drawDesk(x, y, width, height));

  for (let i = 0; i < chairCount; i++) {
    const chairX = x + ((i + 1) * width) / (chairCount + 1);
    group.addChild(drawChair(chairX, y + height + 12));
  }
  return group;
}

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
// drawKitchenFurniture()
// Purpose: a counter along the back wall with stools in front and a small fridge block —
// the Kitchen room's furniture set.
// Reusability: pure PixiJS drawing helper, internal to this module.
// ─────────────────────────────────────────────────────────
function drawKitchenFurniture(zoneX: number, zoneY: number): PIXI.Container {
  const group = new PIXI.Container();

  const counter = new PIXI.Graphics();
  counter.beginFill(COUNTER_FILL_COLOR);
  counter.lineStyle(1.5, COUNTER_BORDER_COLOR, 1);
  counter.drawRoundedRect(zoneX + 20, zoneY + 24, 200, 32, 6);
  counter.endFill();
  group.addChild(counter);

  const fridge = new PIXI.Graphics();
  fridge.beginFill(COUNTER_FILL_COLOR);
  fridge.lineStyle(1.5, COUNTER_BORDER_COLOR, 1);
  fridge.drawRoundedRect(zoneX + 232, zoneY + 24, 28, 60, 4);
  fridge.endFill();
  group.addChild(fridge);

  for (let i = 0; i < 3; i++) {
    group.addChild(drawChair(zoneX + 50 + i * 60, zoneY + 90));
  }

  return group;
}

// ─────────────────────────────────────────────────────────
// drawOpenWorkspaceFurniture()
// Purpose: a grid of small shared 2-person desk pods, distinct from the assigned team-room
// desks — the Open Workspace room's furniture set.
// Reusability: pure PixiJS drawing helper, internal to this module.
// ─────────────────────────────────────────────────────────
function drawOpenWorkspaceFurniture(zoneX: number, zoneY: number): PIXI.Container {
  const group = new PIXI.Container();
  const podPositions = [
    { x: 30, y: 40 },
    { x: 260, y: 40 },
    { x: 30, y: 130 },
    { x: 260, y: 130 },
  ];

  for (const pod of podPositions) {
    group.addChild(drawDesk(zoneX + pod.x, zoneY + pod.y, 100, 45));
    group.addChild(drawChair(zoneX + pod.x + 20, zoneY + pod.y - 10));
    group.addChild(drawChair(zoneX + pod.x + 80, zoneY + pod.y + 55));
  }

  return group;
}

// ─────────────────────────────────────────────────────────
// drawLoungeFurniture()
// Purpose: two facing sofas around a coffee table plus a small shelf — the Lounge room's
// furniture set.
// Reusability: pure PixiJS drawing helper, internal to this module.
// ─────────────────────────────────────────────────────────
function drawLoungeFurniture(zoneX: number, zoneY: number): PIXI.Container {
  const group = new PIXI.Container();

  const sofaTop = new PIXI.Graphics();
  sofaTop.beginFill(SOFA_FILL_COLOR);
  sofaTop.lineStyle(1.5, SOFA_BORDER_COLOR, 1);
  sofaTop.drawRoundedRect(zoneX + 40, zoneY + 30, 200, 40, 10);
  sofaTop.endFill();
  group.addChild(sofaTop);

  const sofaBottom = new PIXI.Graphics();
  sofaBottom.beginFill(SOFA_FILL_COLOR);
  sofaBottom.lineStyle(1.5, SOFA_BORDER_COLOR, 1);
  sofaBottom.drawRoundedRect(zoneX + 40, zoneY + 140, 200, 40, 10);
  sofaBottom.endFill();
  group.addChild(sofaBottom);

  const coffeeTable = new PIXI.Graphics();
  coffeeTable.beginFill(TABLE_FILL_COLOR);
  coffeeTable.drawRoundedRect(zoneX + 110, zoneY + 88, 60, 34, 8);
  coffeeTable.endFill();
  group.addChild(coffeeTable);

  const shelf = new PIXI.Graphics();
  shelf.beginFill(SHELF_FILL_COLOR);
  shelf.lineStyle(1.5, SHELF_BORDER_COLOR, 1);
  shelf.drawRoundedRect(zoneX + 20, zoneY + 190, 60, 20, 3);
  shelf.moveTo(zoneX + 20, zoneY + 200);
  shelf.lineTo(zoneX + 80, zoneY + 200);
  shelf.endFill();
  group.addChild(shelf);

  return group;
}

// ─────────────────────────────────────────────────────────
// drawOfficeZones()
// Purpose: draws every room as a soft-shadowed white card with kind-appropriate furniture
// (desks+chairs, kitchen counter, open-plan pods, or lounge sofas), scattered plant decorations,
// and the meeting-room row — a premium SaaS floor plan rather than colored rectangles or a
// bare grid.
// Reusability: pure PixiJS drawing helper — returns a Container the caller adds to the stage;
// OFFICE_ZONES is exported separately so other code can reuse the same layout without
// re-deriving pixel positions. Meeting-room bounds come from shared/types' MEETING_ROOM_LAYOUT
// (also used by server/src/routes/rooms.ts and MeetingRoomOverlay.tsx) rather than a local copy.
// ─────────────────────────────────────────────────────────
export function drawOfficeZones(): PIXI.Container {
  const layer = new PIXI.Container();

  for (const zone of OFFICE_ZONES) {
    layer.addChild(drawRoomCard(zone.x, zone.y, zone.width, zone.height));

    if (zone.accentColor !== undefined) {
      layer.addChild(drawAccentTag(zone.x, zone.y, zone.accentColor));
    }

    if (zone.kind === 'team' || zone.kind === 'privateOffice') {
      for (const desk of zone.desks ?? []) {
        layer.addChild(
          drawDeskWithChairs(
            zone.x + desk.x,
            zone.y + desk.y,
            desk.width,
            desk.height,
            desk.chairCount ?? 0
          )
        );
      }
    } else if (zone.kind === 'kitchen') {
      layer.addChild(drawKitchenFurniture(zone.x, zone.y));
    } else if (zone.kind === 'openWorkspace') {
      layer.addChild(drawOpenWorkspaceFurniture(zone.x, zone.y));
    } else if (zone.kind === 'lounge') {
      layer.addChild(drawLoungeFurniture(zone.x, zone.y));
    }

    layer.addChild(
      drawZoneLabel(zone.name, zone.x + zone.width / 2, zone.y + zone.height - 8, ZONE_LABEL_FONT_SIZE)
    );
  }

  for (const { x, y } of PLANT_POSITIONS) {
    layer.addChild(drawPlant(x, y));
  }

  for (const room of MEETING_ROOM_LAYOUT) {
    layer.addChild(drawRoomCard(room.x, room.y, room.width, room.height));

    const table = new PIXI.Graphics();
    table.beginFill(DESK_FILL_COLOR);
    table.lineStyle(1.5, DESK_BORDER_COLOR, 1);
    table.drawRoundedRect(room.x + room.width / 2 - 30, room.y + 40, 60, room.height - 80, 6);
    table.endFill();
    layer.addChild(table);

    layer.addChild(
      drawZoneLabel(room.name, room.x + room.width / 2, room.y + room.height - 8, ROOM_LABEL_FONT_SIZE)
    );
  }

  return layer;
}
