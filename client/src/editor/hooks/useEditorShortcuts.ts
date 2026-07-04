// Keyboard shortcuts for the office editor: delete, copy/paste, duplicate, undo/redo, and
// arrow-key nudging.
import { useEffect } from 'react';

import { useEditorStore } from '../useEditorStore';

const NUDGE_PX = 1;
const NUDGE_LARGE_PX = 10;

// ─────────────────────────────────────────────────────────
// useEditorShortcuts()
// Purpose: binds editor keyboard shortcuts at the window level while mounted — Delete/Backspace
// (delete), Ctrl+C/V (copy/paste), Ctrl+D (duplicate), Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y
// (undo/redo), arrows (nudge, Shift for 10px). Ignored while typing in inputs.
// Reusability: side-effect-only hook, mount once from EditorPage.
// ─────────────────────────────────────────────────────────
export function useEditorShortcuts(): void {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const store = useEditorStore.getState();
      const ctrl = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (key === 'delete' || key === 'backspace') {
        e.preventDefault();
        store.deleteSelected();
      } else if (ctrl && key === 'c') {
        store.copySelection();
      } else if (ctrl && key === 'v') {
        store.paste();
      } else if (ctrl && key === 'd') {
        e.preventDefault();
        store.duplicateSelected();
      } else if (ctrl && key === 'z' && e.shiftKey) {
        e.preventDefault();
        store.redo();
      } else if (ctrl && key === 'z') {
        e.preventDefault();
        store.undo();
      } else if (ctrl && key === 'y') {
        e.preventDefault();
        store.redo();
      } else if (key.startsWith('arrow') && store.selectedIds.length > 0) {
        e.preventDefault();
        const step = e.shiftKey ? NUDGE_LARGE_PX : NUDGE_PX;
        const dx = key === 'arrowleft' ? -step : key === 'arrowright' ? step : 0;
        const dy = key === 'arrowup' ? -step : key === 'arrowdown' ? step : 0;
        store.nudgeSelected(dx, dy);
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);
}
