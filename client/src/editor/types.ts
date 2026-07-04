// Entity model for the office editor — every item on the canvas (wall, desk, chair, plant,
// avatar marker...) is one of these JSON objects; the canvas is purely a renderer of this state.

export type EntityType =
  | 'room'
  | 'wall'
  | 'door'
  | 'window'
  | 'desk'
  | 'chair'
  | 'meetingTable'
  | 'plant'
  | 'sofa'
  | 'cabinet'
  | 'whiteboard'
  | 'monitor'
  | 'printer'
  | 'avatar';

export interface OfficeEntity {
  id: string;
  type: EntityType;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Degrees (Konva convention). */
  rotation: number;
  locked: boolean;
  hidden: boolean;
  /** Overrides the type's default colors when set (Inspector-editable). */
  fill?: string;
  stroke?: string;
  /** 0..1 */
  opacity: number;
  metadata: { label?: string };
}

interface TypeDefaults {
  label: string;
  width: number;
  height: number;
  fill: string;
  stroke: string;
}

// Default size/colors per type — used when adding from the palette and as render fallbacks.
export const ENTITY_DEFAULTS: Record<EntityType, TypeDefaults> = {
  room: { label: 'Room', width: 320, height: 220, fill: '#ffffff', stroke: '#e7eaf2' },
  wall: { label: 'Wall', width: 200, height: 12, fill: '#94a3b8', stroke: '#7c8aa0' },
  door: { label: 'Door', width: 56, height: 56, fill: '#b08968', stroke: '#8a6d4b' },
  window: { label: 'Window', width: 96, height: 10, fill: '#bfdbfe', stroke: '#93c5fd' },
  desk: { label: 'Desk', width: 120, height: 50, fill: '#eef2f7', stroke: '#d7deea' },
  chair: { label: 'Chair', width: 22, height: 22, fill: '#cbd5e1', stroke: '#aeb9c8' },
  meetingTable: { label: 'Meeting Table', width: 180, height: 70, fill: '#e2e8f0', stroke: '#cbd5e1' },
  plant: { label: 'Plant', width: 36, height: 40, fill: '#7fb069', stroke: '#5f9451' },
  sofa: { label: 'Sofa', width: 140, height: 46, fill: '#e4ddd0', stroke: '#cfc3ae' },
  cabinet: { label: 'Cabinet', width: 80, height: 34, fill: '#f1ede6', stroke: '#d7d0c4' },
  whiteboard: { label: 'Whiteboard', width: 110, height: 14, fill: '#ffffff', stroke: '#cbd5e1' },
  monitor: { label: 'Monitor', width: 34, height: 24, fill: '#1e293b', stroke: '#0f172a' },
  printer: { label: 'Printer', width: 44, height: 32, fill: '#e2e8f0', stroke: '#cbd5e1' },
  avatar: { label: 'Person', width: 36, height: 36, fill: '#38bdf8', stroke: '#ffffff' },
};

// Palette panel grouping — the left sidebar renders these sections.
export const PALETTE_SECTIONS: Array<{ title: string; types: EntityType[] }> = [
  { title: 'Rooms & Structure', types: ['room', 'wall', 'door', 'window'] },
  { title: 'Desks & Tables', types: ['desk', 'meetingTable', 'chair', 'monitor'] },
  { title: 'Furniture', types: ['sofa', 'cabinet', 'whiteboard', 'printer'] },
  { title: 'Decoration & People', types: ['plant', 'avatar'] },
];

// ─────────────────────────────────────────────────────────
// createEntity()
// Purpose: builds a new entity of a given type at a position, using the type's defaults.
// Reusability: pure factory — used by the palette (add), paste/duplicate (via clone), and the
// office seed layout.
// ─────────────────────────────────────────────────────────
export function createEntity(
  type: EntityType,
  x: number,
  y: number,
  overrides: Partial<OfficeEntity> = {}
): OfficeEntity {
  const d = ENTITY_DEFAULTS[type];
  return {
    id: crypto.randomUUID(),
    type,
    x,
    y,
    width: d.width,
    height: d.height,
    rotation: 0,
    locked: false,
    hidden: false,
    opacity: 1,
    metadata: {},
    ...overrides,
  };
}
