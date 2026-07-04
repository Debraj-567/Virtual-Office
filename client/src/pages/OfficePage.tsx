// The main virtual-office screen: header, map/avatar canvas, and the right info panel.
import { ProximityMediaLayer } from '../components/map/ProximityMediaLayer';
import { Header } from '../components/layout/Header';
import { RightPanel } from '../components/layout/RightPanel';
import { useProximity } from '../hooks/useProximity';
import { MapCanvas } from '../pixi/MapCanvas';

// ─────────────────────────────────────────────────────────
// OfficePage()
// Purpose: top-level page shown once a user is in the office — hosts the header, map canvas,
// and right info panel.
// Reusability: not reusable — one of the app's top-level routed pages (see pages/).
// ─────────────────────────────────────────────────────────
export function OfficePage() {
  useProximity();

  return (
    <div className="flex min-h-screen flex-col bg-slate-100 text-slate-800">
      <Header />
      <div className="flex flex-1 overflow-hidden">
        <main className="flex flex-1 items-start justify-center overflow-auto p-6">
          <div className="relative rounded-lg shadow-sm">
            <MapCanvas />
            <ProximityMediaLayer />
          </div>
        </main>
        <RightPanel />
      </div>
    </div>
  );
}
