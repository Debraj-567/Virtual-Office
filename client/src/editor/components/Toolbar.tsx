// Top toolbar: undo/redo, zoom controls, grid & snap toggles, and JSON export. Share is shown
// disabled — real-time collaboration isn't built yet and we don't fake it.
import { useEditorStore, ZOOM_MAX, ZOOM_MIN } from '../useEditorStore';

const ZOOM_STEP_FACTOR = 1.25;

// ─────────────────────────────────────────────────────────
// downloadJson()
// Purpose: serializes the current entity document and triggers a browser download — the honest
// "Export" (the document *is* JSON; no raster involved).
// Reusability: standalone helper; any future export menu can call it.
// ─────────────────────────────────────────────────────────
function downloadJson() {
  const { entities } = useEditorStore.getState();
  const blob = new Blob([JSON.stringify(entities, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'office-floorplan.json';
  a.click();
  URL.revokeObjectURL(url);
}

// ─────────────────────────────────────────────────────────
// Toolbar()
// Purpose: the editor's top control strip — history, zoom, grid/snap toggles, export.
// Reusability: single toolbar, mounted once by EditorPage.
// ─────────────────────────────────────────────────────────
export function Toolbar() {
  const zoom = useEditorStore((s) => s.zoom);
  const canUndo = useEditorStore((s) => s.past.length > 0);
  const canRedo = useEditorStore((s) => s.future.length > 0);
  const gridVisible = useEditorStore((s) => s.gridVisible);
  const snapEnabled = useEditorStore((s) => s.snapEnabled);
  const { undo, redo, setZoom, toggleGrid, toggleSnap } = useEditorStore.getState();

  const btn = 'rounded-lg border border-border px-2.5 py-1.5 text-sm text-ink transition hover:bg-surface disabled:cursor-not-allowed disabled:text-muted';
  const toggleBtn = (active: boolean) =>
    `rounded-lg border px-2.5 py-1.5 text-sm transition ${
      active ? 'border-primary/40 bg-primary/10 text-primary' : 'border-border text-ink hover:bg-surface'
    }`;

  return (
    <div className="flex h-14 items-center gap-2 border-b border-border bg-white px-4 shadow-nav">
      <span className="mr-2 text-sm font-semibold text-ink">Office Editor</span>

      <button type="button" className={btn} disabled={!canUndo} onClick={undo} title="Undo (Ctrl+Z)">
        ↩
      </button>
      <button type="button" className={btn} disabled={!canRedo} onClick={redo} title="Redo (Ctrl+Y)">
        ↪
      </button>

      <div className="mx-2 h-6 w-px bg-border" />

      <button type="button" className={btn} onClick={() => setZoom(zoom / ZOOM_STEP_FACTOR)} disabled={zoom <= ZOOM_MIN}>
        −
      </button>
      <span className="w-12 text-center text-xs text-muted">{Math.round(zoom * 100)}%</span>
      <button type="button" className={btn} onClick={() => setZoom(zoom * ZOOM_STEP_FACTOR)} disabled={zoom >= ZOOM_MAX}>
        +
      </button>

      <div className="mx-2 h-6 w-px bg-border" />

      <button type="button" className={toggleBtn(gridVisible)} onClick={toggleGrid}>
        Grid
      </button>
      <button type="button" className={toggleBtn(snapEnabled)} onClick={toggleSnap}>
        Snap
      </button>

      <div className="ml-auto flex items-center gap-2">
        <button type="button" className={btn} onClick={downloadJson}>
          Export JSON
        </button>
        <button
          type="button"
          className={btn}
          disabled
          title="Sharing arrives with real-time collaboration (not built yet)"
        >
          Share
        </button>
      </div>
    </div>
  );
}
