// The main virtual-office screen: header, map/avatar canvas, and the right info panel.
import { useEffect, useRef, useState } from 'react';

import { MeetingRoomOverlay } from '../components/map/MeetingRoomOverlay';
import { ProximityMediaLayer } from '../components/map/ProximityMediaLayer';
import { Header } from '../components/layout/Header';
import { RightPanel } from '../components/layout/RightPanel';
import { useProximity } from '../hooks/useProximity';
import {
  MAP_HEIGHT_PX,
  MAP_WIDTH_PX,
  ZOOM_DEFAULT,
  ZOOM_MAX,
  ZOOM_MIN,
  ZOOM_STEP,
} from '../lib/constants';
import { MapCanvas } from '../pixi/MapCanvas';

const MAIN_PADDING_PX = 24;

// ─────────────────────────────────────────────────────────
// OfficePage()
// Purpose: top-level page shown once a user is in the office — hosts the header, map canvas,
// and right info panel. The map auto-fits the available pane (recomputed when the window
// resizes or the sidebar collapses/expands) so the whole office is always on screen at 100%;
// the header zoom acts as a multiplier on top of that fit. Scaling is a presentational CSS
// transform — movement/proximity math still operates in fixed world-pixel coordinates.
// Reusability: not reusable — one of the app's top-level routed pages (see pages/).
// ─────────────────────────────────────────────────────────
export function OfficePage() {
  useProximity();
  const [zoom, setZoom] = useState(ZOOM_DEFAULT);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [fitZoom, setFitZoom] = useState(0.5);
  const mainRef = useRef<HTMLElement | null>(null);

  // Fit the full 1600x1200 map into whatever space the center pane currently has.
  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      const w = el.clientWidth - MAIN_PADDING_PX * 2;
      const h = el.clientHeight - MAIN_PADDING_PX * 2;
      setFitZoom(Math.max(0.1, Math.min(w / MAP_WIDTH_PX, h / MAP_HEIGHT_PX)));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const scale = fitZoom * zoom;

  return (
    <div className="flex h-screen flex-col bg-surface text-ink">
      <Header
        zoom={zoom}
        onZoomIn={() => setZoom((z) => Math.min(ZOOM_MAX, +(z + ZOOM_STEP).toFixed(2)))}
        onZoomOut={() => setZoom((z) => Math.max(ZOOM_MIN, +(z - ZOOM_STEP).toFixed(2)))}
      />
      <div className="flex min-h-0 flex-1">
        {/* flex + m-auto centers the map both ways and still scrolls correctly when zoomed in. */}
        <main ref={mainRef} className="flex min-w-0 flex-1 overflow-auto" style={{ padding: MAIN_PADDING_PX }}>
          {/* The wrapper takes the *scaled* layout size (CSS transforms don't affect layout),
              so centering and scrollbars behave correctly at any zoom. */}
          <div
            className="relative m-auto"
            style={{ width: MAP_WIDTH_PX * scale, height: MAP_HEIGHT_PX * scale }}
          >
            <div
              className="absolute left-0 top-0"
              style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}
            >
              <MapCanvas />
              <ProximityMediaLayer />
              <MeetingRoomOverlay />
            </div>
          </div>
        </main>
        <RightPanel open={sidebarOpen} onToggle={() => setSidebarOpen((v) => !v)} />
      </div>
    </div>
  );
}
