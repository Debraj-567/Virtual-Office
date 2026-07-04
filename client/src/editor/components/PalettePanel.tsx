// Left sidebar: the object palette — drag an item onto the canvas (HTML5 drag) or click to add
// it at the viewport center.
import { motion } from 'framer-motion';

import { useEditorStore } from '../useEditorStore';
import { ENTITY_DEFAULTS, PALETTE_SECTIONS, type EntityType } from '../types';

// ─────────────────────────────────────────────────────────
// PalettePanel()
// Purpose: renders the grouped object palette; each item sets an `entity-type` payload on HTML5
// drag (EditorCanvas's onDrop reads it) and supports click-to-add at the current view center.
// Reusability: single panel, mounted once by EditorPage.
// ─────────────────────────────────────────────────────────
export function PalettePanel() {
  const addAtViewCenter = (type: EntityType) => {
    const { pan, zoom, addEntityAt } = useEditorStore.getState();
    // Approximate visible center in world coords; exact pane size lives in EditorCanvas, but
    // half a typical viewport is close enough for a click-add affordance.
    addEntityAt(type, (-pan.x + 480) / zoom, (-pan.y + 320) / zoom);
  };

  return (
    <aside className="flex w-56 flex-shrink-0 flex-col gap-5 overflow-y-auto border-r border-border bg-white p-4">
      {PALETTE_SECTIONS.map((section) => (
        <div key={section.title}>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
            {section.title}
          </h2>
          <div className="grid grid-cols-2 gap-2">
            {section.types.map((type) => (
              <motion.button
                key={type}
                type="button"
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.97 }}
                draggable
                onDragStart={(e) =>
                  (e as unknown as React.DragEvent).dataTransfer?.setData('entity-type', type)
                }
                onClick={() => addAtViewCenter(type)}
                className="flex flex-col items-center gap-1.5 rounded-xl border border-border bg-surface px-2 py-3 text-xs font-medium text-ink transition hover:border-primary/40 hover:shadow-card"
              >
                <span
                  className="h-6 w-10 rounded-md border"
                  style={{
                    backgroundColor: ENTITY_DEFAULTS[type].fill,
                    borderColor: ENTITY_DEFAULTS[type].stroke,
                  }}
                />
                {ENTITY_DEFAULTS[type].label}
              </motion.button>
            ))}
          </div>
        </div>
      ))}
      <p className="mt-auto text-[11px] leading-relaxed text-muted">
        Drag onto the canvas or click to add. Hold Space to pan, scroll to zoom.
      </p>
    </aside>
  );
}
