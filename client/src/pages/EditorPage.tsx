// The office floor-plan editor screen: palette (left), toolbar (top), infinite Konva canvas
// (center), properties inspector (right), status bar (bottom). The document is pure JSON
// entities — see editor/types.ts; the live multiplayer office remains a separate mode.
import { useState } from 'react';

import { EditorCanvas } from '../editor/canvas/EditorCanvas';
import { InspectorPanel } from '../editor/components/InspectorPanel';
import { PalettePanel } from '../editor/components/PalettePanel';
import { StatusBar } from '../editor/components/StatusBar';
import { Toolbar } from '../editor/components/Toolbar';
import { useEditorShortcuts } from '../editor/hooks/useEditorShortcuts';

// ─────────────────────────────────────────────────────────
// EditorPage()
// Purpose: assembles the editor layout and owns transient UI state (mouse world position for
// the status bar). All document state lives in useEditorStore.
// Reusability: not reusable — one of the app's top-level pages (see pages/).
// ─────────────────────────────────────────────────────────
export function EditorPage() {
  useEditorShortcuts();
  const [mouseWorld, setMouseWorld] = useState({ x: 0, y: 0 });

  return (
    <div className="flex h-screen flex-col bg-surface text-ink">
      <Toolbar />
      <div className="flex min-h-0 flex-1">
        <PalettePanel />
        <main className="min-w-0 flex-1">
          <EditorCanvas onMouseWorldMove={setMouseWorld} />
        </main>
        <InspectorPanel />
      </div>
      <StatusBar mouseWorld={mouseWorld} />
    </div>
  );
}
