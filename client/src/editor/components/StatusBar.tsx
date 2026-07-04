// Bottom status bar: live mouse world coordinates, zoom level, and document/selection counts.
import { useEditorStore } from '../useEditorStore';

interface StatusBarProps {
  mouseWorld: { x: number; y: number };
}

// ─────────────────────────────────────────────────────────
// StatusBar()
// Purpose: the editor's bottom information strip.
// Reusability: single bar, mounted once by EditorPage.
// ─────────────────────────────────────────────────────────
export function StatusBar({ mouseWorld }: StatusBarProps) {
  const zoom = useEditorStore((s) => s.zoom);
  const entityCount = useEditorStore((s) => s.entities.length);
  const selectedCount = useEditorStore((s) => s.selectedIds.length);

  return (
    <div className="flex h-7 items-center gap-4 border-t border-border bg-white px-4 text-[11px] text-muted">
      <span>
        x {Math.round(mouseWorld.x)} · y {Math.round(mouseWorld.y)}
      </span>
      <span>{Math.round(zoom * 100)}%</span>
      <span className="ml-auto">
        {selectedCount > 0 ? `${selectedCount} selected · ` : ''}
        {entityCount} objects
      </span>
    </div>
  );
}
