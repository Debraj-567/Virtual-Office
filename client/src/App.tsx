// Root app component. Routing (login gate, admin page) arrives in Section H; for now this
// renders the office directly.
import { OfficePage } from './pages/OfficePage';

// ─────────────────────────────────────────────────────────
// App()
// Purpose: top-level component; currently renders OfficePage directly with no routing.
// Reusability: not reusable — the single root component, extended as later sections add
// pages/routing (LoginPage, AdminPage).
// ─────────────────────────────────────────────────────────
function App() {
  return <OfficePage />;
}

export default App;
