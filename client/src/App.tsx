// Root app component. Routing (login gate, admin page) arrives in Section H; for now this gates
// the office behind a simple name-entry prompt.
import { useState } from 'react';

import { NamePrompt } from './components/auth/NamePrompt';
import { OfficePage } from './pages/OfficePage';

// ─────────────────────────────────────────────────────────
// App()
// Purpose: top-level component; shows NamePrompt until the user confirms a display name, then
// renders OfficePage.
// Reusability: not reusable — the single root component, extended as later sections add
// pages/routing (LoginPage, AdminPage).
// ─────────────────────────────────────────────────────────
function App() {
  const [hasEnteredOffice, setHasEnteredOffice] = useState(false);

  if (!hasEnteredOffice) {
    return <NamePrompt onConfirm={() => setHasEnteredOffice(true)} />;
  }

  return <OfficePage />;
}

export default App;
