// The main virtual-office screen: connection status + the map/avatar canvas.
import { useEffect, useState } from 'react';

import { ProximityMediaLayer } from '../components/map/ProximityMediaLayer';
import { useProximity } from '../hooks/useProximity';
import { socket } from '../lib/socket';
import { MapCanvas } from '../pixi/MapCanvas';

// ─────────────────────────────────────────────────────────
// OfficePage()
// Purpose: top-level page shown once a user is in the office — hosts the map canvas and a
// small connection-status badge.
// Reusability: not reusable — one of the app's top-level routed pages (see pages/).
// ─────────────────────────────────────────────────────────
export function OfficePage() {
  const [isConnected, setIsConnected] = useState(socket.connected);

  useProximity();

  useEffect(() => {
    const handleConnect = () => setIsConnected(true);
    const handleDisconnect = () => setIsConnected(false);

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
    };
  }, []);

  return (
    <div className="flex min-h-screen flex-col items-center gap-4 bg-slate-100 p-6 text-slate-800">
      <div className="flex w-full max-w-4xl items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2 shadow-sm">
        <span
          className={`h-2.5 w-2.5 rounded-full ${isConnected ? 'bg-emerald-500' : 'bg-red-500'}`}
        />
        <span className="text-sm">{isConnected ? 'Connected to server' : 'Disconnected'}</span>
        <span className="ml-auto text-xs text-slate-400">Move with WASD or arrow keys</span>
      </div>
      <div className="relative rounded-lg shadow-sm">
        <MapCanvas />
        <ProximityMediaLayer />
      </div>
    </div>
  );
}
