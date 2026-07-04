// Zustand store for the office editor: the entity document (render order = z-order), selection,
// clipboard, snapshot-based undo/redo history, and viewport/grid settings.
import { create } from 'zustand';

import { buildSeedOffice } from './seedOffice';
import { createEntity, type EntityType, type OfficeEntity } from './types';

const HISTORY_LIMIT = 50;
const PASTE_OFFSET_PX = 24;

export const GRID_MINOR_PX = 32;
export const ZOOM_MIN = 0.15;
export const ZOOM_MAX = 4;

interface EditorState {
  entities: OfficeEntity[];
  selectedIds: string[];
  clipboard: OfficeEntity[];
  past: OfficeEntity[][];
  future: OfficeEntity[][];
  zoom: number;
  pan: { x: number; y: number };
  gridVisible: boolean;
  snapEnabled: boolean;

  commit: (next: OfficeEntity[]) => void;
  setSelected: (ids: string[]) => void;
  addEntityAt: (type: EntityType, x: number, y: number) => void;
  updateSelected: (patch: Partial<OfficeEntity>) => void;
  updateEntity: (id: string, patch: Partial<OfficeEntity>) => void;
  deleteSelected: () => void;
  duplicateSelected: () => void;
  copySelection: () => void;
  paste: () => void;
  bringForward: () => void;
  sendBackward: () => void;
  nudgeSelected: (dx: number, dy: number) => void;
  undo: () => void;
  redo: () => void;
  setZoom: (zoom: number) => void;
  setPan: (pan: { x: number; y: number }) => void;
  toggleGrid: () => void;
  toggleSnap: () => void;
}

// ─────────────────────────────────────────────────────────
// cloneWithNewIds()
// Purpose: deep-clones entities with fresh ids and a small offset — shared by paste and
// duplicate so both behave identically.
// Reusability: internal helper for this store only.
// ─────────────────────────────────────────────────────────
function cloneWithNewIds(source: OfficeEntity[]): OfficeEntity[] {
  return source.map((ent) => ({
    ...ent,
    id: crypto.randomUUID(),
    x: ent.x + PASTE_OFFSET_PX,
    y: ent.y + PASTE_OFFSET_PX,
    metadata: { ...ent.metadata },
  }));
}

export const useEditorStore = create<EditorState>((set, get) => ({
  entities: buildSeedOffice(),
  selectedIds: [],
  clipboard: [],
  past: [],
  future: [],
  zoom: 0.55,
  pan: { x: 60, y: 40 },
  gridVisible: true,
  snapEnabled: true,

  // Every document mutation goes through commit so undo/redo sees a consistent history.
  commit: (next) =>
    set((s) => ({
      past: [...s.past.slice(-(HISTORY_LIMIT - 1)), s.entities],
      entities: next,
      future: [],
    })),

  setSelected: (ids) => set({ selectedIds: ids }),

  addEntityAt: (type, x, y) => {
    const ent = createEntity(type, x, y);
    get().commit([...get().entities, ent]);
    set({ selectedIds: [ent.id] });
  },

  updateSelected: (patch) => {
    const { entities, selectedIds, commit } = get();
    // Locked entities ignore edits — except the `locked` patch itself, or Unlock would be a no-op.
    const isLockPatch = 'locked' in patch;
    commit(
      entities.map((ent) =>
        selectedIds.includes(ent.id) && (isLockPatch || !ent.locked) ? { ...ent, ...patch } : ent
      )
    );
  },

  updateEntity: (id, patch) => {
    const { entities, commit } = get();
    commit(entities.map((ent) => (ent.id === id ? { ...ent, ...patch } : ent)));
  },

  deleteSelected: () => {
    const { entities, selectedIds, commit } = get();
    commit(entities.filter((ent) => !selectedIds.includes(ent.id) || ent.locked));
    set({ selectedIds: [] });
  },

  duplicateSelected: () => {
    const { entities, selectedIds, commit } = get();
    const clones = cloneWithNewIds(entities.filter((ent) => selectedIds.includes(ent.id)));
    if (clones.length === 0) return;
    commit([...entities, ...clones]);
    set({ selectedIds: clones.map((c) => c.id) });
  },

  copySelection: () => {
    const { entities, selectedIds } = get();
    set({ clipboard: entities.filter((ent) => selectedIds.includes(ent.id)) });
  },

  paste: () => {
    const { entities, clipboard, commit } = get();
    const clones = cloneWithNewIds(clipboard);
    if (clones.length === 0) return;
    commit([...entities, ...clones]);
    set({ selectedIds: clones.map((c) => c.id) });
  },

  // Render order = z-order, so forward/backward are array moves.
  bringForward: () => {
    const { entities, selectedIds, commit } = get();
    const next = [...entities];
    for (let i = next.length - 2; i >= 0; i--) {
      if (selectedIds.includes(next[i].id) && !selectedIds.includes(next[i + 1].id)) {
        [next[i], next[i + 1]] = [next[i + 1], next[i]];
      }
    }
    commit(next);
  },

  sendBackward: () => {
    const { entities, selectedIds, commit } = get();
    const next = [...entities];
    for (let i = 1; i < next.length; i++) {
      if (selectedIds.includes(next[i].id) && !selectedIds.includes(next[i - 1].id)) {
        [next[i], next[i - 1]] = [next[i - 1], next[i]];
      }
    }
    commit(next);
  },

  nudgeSelected: (dx, dy) => {
    const { entities, selectedIds, commit } = get();
    commit(
      entities.map((ent) =>
        selectedIds.includes(ent.id) && !ent.locked
          ? { ...ent, x: ent.x + dx, y: ent.y + dy }
          : ent
      )
    );
  },

  undo: () =>
    set((s) => {
      const prev = s.past[s.past.length - 1];
      if (!prev) return s;
      return {
        ...s,
        entities: prev,
        past: s.past.slice(0, -1),
        future: [s.entities, ...s.future],
        selectedIds: [],
      };
    }),

  redo: () =>
    set((s) => {
      const next = s.future[0];
      if (!next) return s;
      return {
        ...s,
        entities: next,
        future: s.future.slice(1),
        past: [...s.past, s.entities],
        selectedIds: [],
      };
    }),

  setZoom: (zoom) => set({ zoom: Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom)) }),
  setPan: (pan) => set({ pan }),
  toggleGrid: () => set((s) => ({ gridVisible: !s.gridVisible })),
  toggleSnap: () => set((s) => ({ snapEnabled: !s.snapEnabled })),
}));
