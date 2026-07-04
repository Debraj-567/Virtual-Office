// Right sidebar: the properties inspector for the current selection — position, size, rotation,
// colors, opacity, z-order, lock/hide, duplicate, delete.
import { ENTITY_DEFAULTS } from '../types';
import { useEditorStore } from '../useEditorStore';

// ─────────────────────────────────────────────────────────
// NumberField()
// Purpose: one labeled numeric input bound to an entity property.
// Reusability: internal building block for this inspector.
// ─────────────────────────────────────────────────────────
function NumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-2 text-xs text-muted">
      {label}
      <input
        type="number"
        value={Math.round(value)}
        onChange={(e) => {
          const v = Number(e.target.value);
          if (!Number.isNaN(v)) onChange(v);
        }}
        className="w-20 rounded-lg border border-border bg-surface px-2 py-1 text-right text-xs text-ink outline-none focus:border-primary"
      />
    </label>
  );
}

// ─────────────────────────────────────────────────────────
// InspectorPanel()
// Purpose: shows editable properties for a single-selected entity, or bulk actions (delete/
// duplicate/z-order) when several are selected; empty state when nothing is selected.
// Reusability: single panel, mounted once by EditorPage.
// ─────────────────────────────────────────────────────────
export function InspectorPanel() {
  const entities = useEditorStore((s) => s.entities);
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const {
    updateSelected,
    deleteSelected,
    duplicateSelected,
    bringForward,
    sendBackward,
  } = useEditorStore.getState();

  const selected = entities.filter((ent) => selectedIds.includes(ent.id));
  const single = selected.length === 1 ? selected[0] : null;

  const actionBtn =
    'flex-1 rounded-lg border border-border px-2 py-1.5 text-xs text-ink transition hover:bg-surface';

  if (selected.length === 0) {
    return (
      <aside className="w-64 flex-shrink-0 border-l border-border bg-white p-4">
        <p className="text-xs text-muted">
          Select an object to edit its properties. Shift-click for multi-select, or drag a
          marquee over empty space.
        </p>
      </aside>
    );
  }

  return (
    <aside className="flex w-64 flex-shrink-0 flex-col gap-4 overflow-y-auto border-l border-border bg-white p-4">
      <h2 className="text-sm font-semibold text-ink">
        {single ? ENTITY_DEFAULTS[single.type].label : `${selected.length} objects`}
      </h2>

      {single && (
        <>
          {single.type === 'room' && (
            <label className="flex flex-col gap-1 text-xs text-muted">
              Name
              <input
                type="text"
                value={single.metadata.label ?? ''}
                onChange={(e) => updateSelected({ metadata: { label: e.target.value } })}
                className="rounded-lg border border-border bg-surface px-2 py-1.5 text-xs text-ink outline-none focus:border-primary"
              />
            </label>
          )}

          <div className="grid grid-cols-2 gap-2">
            <NumberField label="X" value={single.x} onChange={(x) => updateSelected({ x })} />
            <NumberField label="Y" value={single.y} onChange={(y) => updateSelected({ y })} />
            <NumberField label="W" value={single.width} onChange={(width) => updateSelected({ width })} />
            <NumberField label="H" value={single.height} onChange={(height) => updateSelected({ height })} />
          </div>
          <NumberField
            label="Rotation °"
            value={single.rotation}
            onChange={(rotation) => updateSelected({ rotation })}
          />

          <label className="flex items-center justify-between text-xs text-muted">
            Fill
            <input
              type="color"
              value={single.fill ?? ENTITY_DEFAULTS[single.type].fill}
              onChange={(e) => updateSelected({ fill: e.target.value })}
              className="h-7 w-14 cursor-pointer rounded border border-border"
            />
          </label>
          <label className="flex items-center justify-between text-xs text-muted">
            Stroke
            <input
              type="color"
              value={single.stroke ?? ENTITY_DEFAULTS[single.type].stroke}
              onChange={(e) => updateSelected({ stroke: e.target.value })}
              className="h-7 w-14 cursor-pointer rounded border border-border"
            />
          </label>
          <label className="flex items-center justify-between gap-2 text-xs text-muted">
            Opacity
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={single.opacity}
              onChange={(e) => updateSelected({ opacity: Number(e.target.value) })}
              className="w-28 accent-primary"
            />
          </label>
        </>
      )}

      <div className="flex gap-2">
        <button type="button" className={actionBtn} onClick={bringForward}>
          Forward
        </button>
        <button type="button" className={actionBtn} onClick={sendBackward}>
          Backward
        </button>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          className={actionBtn}
          onClick={() => updateSelected({ locked: !selected.every((ent) => ent.locked) })}
        >
          {selected.every((ent) => ent.locked) ? 'Unlock' : 'Lock'}
        </button>
        <button
          type="button"
          className={actionBtn}
          onClick={() => updateSelected({ hidden: !selected.every((ent) => ent.hidden) })}
        >
          {selected.every((ent) => ent.hidden) ? 'Show' : 'Hide'}
        </button>
      </div>
      <div className="flex gap-2">
        <button type="button" className={actionBtn} onClick={duplicateSelected}>
          Duplicate
        </button>
        <button
          type="button"
          className="flex-1 rounded-lg border border-red-200 px-2 py-1.5 text-xs text-red-600 transition hover:bg-red-50"
          onClick={deleteSelected}
        >
          Delete
        </button>
      </div>
    </aside>
  );
}
