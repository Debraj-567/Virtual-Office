// The main virtual-office screen: header, map/avatar canvas, and the right info panel.
import { useState } from 'react';

import { MeetingRoomOverlay } from '../components/map/MeetingRoomOverlay';
import { ProximityMediaLayer } from '../components/map/ProximityMediaLayer';
import { Header } from '../components/layout/Header';
import { RightPanel } from '../components/layout/RightPanel';
import { useProximity } from '../hooks/useProximity';
import { ZOOM_DEFAULT, ZOOM_MAX, ZOOM_MIN, ZOOM_STEP } from '../lib/constants';
import { MapCanvas } from '../pixi/MapCanvas';

// ─────────────────────────────────────────────────────────
// OfficePage()
// Purpose: top-level page shown once a user is in the office — hosts the header, map canvas,
// and right info panel, and owns the map's zoom level (a presentational CSS transform; it never
// touches movement/proximity math, which all operate in fixed world-pixel coordinates). Uses the
// full viewport rather than a small fixed-size card, since the map is a large (1600x1200px)
// interactive space that needs real room to move around in.
// Reusability: not reusable — one of the app's top-level routed pages (see pages/).
// ─────────────────────────────────────────────────────────
export function OfficePage() {
  useProximity();
  const [zoom, setZoom] = useState(ZOOM_DEFAULT);

  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <Header
        zoom={zoom}
        onZoomIn={() => setZoom((z) => Math.min(ZOOM_MAX, +(z + ZOOM_STEP).toFixed(2)))}
        onZoomOut={() => setZoom((z) => Math.max(ZOOM_MIN, +(z - ZOOM_STEP).toFixed(2)))}
      />
      <div className="flex flex-1 overflow-hidden">
        <main className="flex flex-1 items-start justify-center overflow-auto p-6">
          <div
            className="relative transition-transform duration-200"
            style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}
          >
            <MapCanvas />
            <ProximityMediaLayer />
            <MeetingRoomOverlay />
          </div>
        </main>
        <RightPanel />
      </div>
    </div>
  );
}
