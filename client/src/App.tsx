// Root app component: name-entry gate, then a mode switch between the live multiplayer office
// and the floor-plan editor. Routing (login gate, admin page) arrives in Section H.
import { useState } from 'react';

import { NamePrompt } from './components/auth/NamePrompt';
import { EditorPage } from './pages/EditorPage';
import { OfficePage } from './pages/OfficePage';

type AppMode = 'office' | 'editor';

// ─────────────────────────────────────────────────────────
// App()
// Purpose: top-level component; shows NamePrompt until the user confirms a display name, then
// renders either the live office or the editor, with a floating mode toggle. The two modes are
// independent — the editor never touches the socket/LiveKit connections the office owns.
// Reusability: not reusable — the single root component.
// ─────────────────────────────────────────────────────────
function App() {
  const [hasEnteredOffice, setHasEnteredOffice] = useState(false);
  const [mode, setMode] = useState<AppMode>('office');

  if (!hasEnteredOffice) {
    return <NamePrompt onConfirm={() => setHasEnteredOffice(true)} />;
  }

  const pill = (target: AppMode, label: string) => (
    <button
      type="button"
      onClick={() => setMode(target)}
      className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
        mode === target ? 'bg-primary text-white' : 'text-ink hover:bg-surface'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="relative">
      {mode === 'office' ? <OfficePage /> : <EditorPage />}
      <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 rounded-full border border-border bg-white/90 p-1 shadow-nav backdrop-blur">
        {pill('office', 'Office')}
        {pill('editor', 'Editor')}
      </div>
    </div>
  );
}

export default App;
