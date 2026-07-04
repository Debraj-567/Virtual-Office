// Recreates the office floor plan as editable JSON entities — no background image; every wall,
// room, desk, chair, and plant is an independent object the editor can move/resize/delete.
import { createEntity, type OfficeEntity } from './types';

// ─────────────────────────────────────────────────────────
// deskWithChairs()
// Purpose: builds one desk plus evenly-spaced chairs along its lower (and optionally upper)
// edge — the recurring seating cluster used across team rooms.
// Reusability: pure helper, internal to the seed layout.
// ─────────────────────────────────────────────────────────
function deskWithChairs(
  x: number,
  y: number,
  width: number,
  height: number,
  below: number,
  above = 0
): OfficeEntity[] {
  const out: OfficeEntity[] = [createEntity('desk', x, y, { width, height })];
  for (let i = 0; i < below; i++) {
    out.push(createEntity('chair', x + ((i + 1) * width) / (below + 1) - 11, y + height + 8));
  }
  for (let i = 0; i < above; i++) {
    out.push(createEntity('chair', x + ((i + 1) * width) / (above + 1) - 11, y - 30));
  }
  return out;
}

// ─────────────────────────────────────────────────────────
// buildSeedOffice()
// Purpose: the default document — an office recreated as ~90 editable vector entities (rooms,
// outer walls, doors, windows, furnished team areas, meeting rooms), mirroring the live map's
// layout so both modes describe the same office.
// Reusability: called once by the editor store as initial state; also handy as a "reset" target.
// ─────────────────────────────────────────────────────────
export function buildSeedOffice(): OfficeEntity[] {
  const e: OfficeEntity[] = [];
  const room = (label: string, x: number, y: number, w: number, h: number) =>
    e.push(createEntity('room', x, y, { width: w, height: h, metadata: { label } }));

  // Rooms first so they sit lowest in z-order (render order = array order).
  room('CEO Office', 650, 40, 300, 200);
  room('Private Office', 460, 40, 170, 120);
  room('Private Office', 970, 40, 170, 120);
  room('Development Team', 80, 320, 600, 400);
  room('AI Team', 920, 320, 600, 400);
  room('Kitchen', 80, 740, 280, 220);
  room('Open Workspace', 560, 740, 480, 220);
  room('Lounge', 1240, 740, 280, 220);
  room('Meeting Room 1', 80, 1000, 330, 160);
  room('Meeting Room 2', 450, 1000, 330, 160);
  room('Conference Room', 820, 1000, 330, 160);
  room('Board Room', 1190, 1000, 330, 160);

  // Outer walls + a few openings drawn as door/window objects.
  e.push(createEntity('wall', 40, 20, { width: 1520, height: 12 }));
  e.push(createEntity('wall', 40, 1180, { width: 1520, height: 12 }));
  e.push(createEntity('wall', 28, 20, { width: 12, height: 1172 }));
  e.push(createEntity('wall', 1560, 20, { width: 12, height: 1172 }));
  e.push(createEntity('door', 780, 14, {}));
  e.push(createEntity('window', 240, 21, {}));
  e.push(createEntity('window', 1240, 21, {}));
  e.push(createEntity('window', 22, 500, { width: 10, height: 96 }));

  // CEO office.
  e.push(...deskWithChairs(700, 120, 200, 50, 2, 1));
  e.push(createEntity('monitor', 780, 132, {}));

  // Private offices.
  e.push(...deskWithChairs(495, 85, 100, 40, 1));
  e.push(...deskWithChairs(1005, 85, 100, 40, 1));

  // Development team: two long desk rows.
  e.push(...deskWithChairs(120, 380, 520, 55, 5));
  e.push(...deskWithChairs(120, 480, 520, 55, 5));
  e.push(createEntity('whiteboard', 140, 335, {}));

  // AI team.
  e.push(...deskWithChairs(960, 380, 520, 55, 5));
  e.push(...deskWithChairs(960, 480, 520, 55, 5));
  e.push(createEntity('whiteboard', 1360, 335, {}));

  // Kitchen: counter (cabinet), printer nook, stools.
  e.push(createEntity('cabinet', 100, 770, { width: 200, height: 32 }));
  e.push(createEntity('cabinet', 310, 770, { width: 28, height: 60 }));
  for (let i = 0; i < 3; i++) e.push(createEntity('chair', 130 + i * 60, 830));

  // Open workspace: four 2-person pods.
  for (const [px, py] of [
    [590, 780],
    [820, 780],
    [590, 870],
    [820, 870],
  ]) {
    e.push(createEntity('desk', px, py, { width: 100, height: 45 }));
    e.push(createEntity('chair', px + 10, py - 28));
    e.push(createEntity('chair', px + 70, py + 50));
  }
  e.push(createEntity('printer', 985, 900, {}));

  // Lounge: sofas + coffee table.
  e.push(createEntity('sofa', 1280, 780, { width: 200, height: 40 }));
  e.push(createEntity('sofa', 1280, 890, { width: 200, height: 40 }));
  e.push(createEntity('cabinet', 1350, 838, { width: 60, height: 34 }));

  // Meeting rooms: table + chairs both sides.
  for (const [rx, ry] of [
    [80, 1000],
    [450, 1000],
    [820, 1000],
    [1190, 1000],
  ]) {
    e.push(createEntity('meetingTable', rx + 105, ry + 45, { width: 120, height: 70 }));
    for (let i = 0; i < 3; i++) {
      e.push(createEntity('chair', rx + 115 + i * 40, ry + 14));
      e.push(createEntity('chair', rx + 115 + i * 40, ry + 122));
    }
  }

  // Plants scattered through walkways.
  for (const [px, py] of [
    [60, 260],
    [740, 270],
    [850, 270],
    [1520, 260],
    [420, 850],
    [1140, 850],
  ]) {
    e.push(createEntity('plant', px, py));
  }

  return e;
}
