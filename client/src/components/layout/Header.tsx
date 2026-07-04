// Top app header: workspace name, live Socket.io connection status, and the local user's
// identity chip.
import { useEffect, useState } from 'react';

import { socket } from '../../lib/socket';
import { pickAvatarColor } from '../../pixi/avatarSprite';
import { useUserStore } from '../../state/useUserStore';

// ─────────────────────────────────────────────────────────
// Header()
// Purpose: persistent top bar showing the workspace name, live connection status, and the local
// user's name/avatar chip. Search/floor-selector controls from the reference design are
// intentionally omitted until they'd have real behavior to drive.
// Reusability: single app-wide header, rendered once by OfficePage.
// ─────────────────────────────────────────────────────────
export function Header() {
  const { userId, displayName } = useUserStore();
  const [isConnected, setIsConnected] = useState(socket.connected);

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

  const avatarColorHex = `#${pickAvatarColor(userId).toString(16).padStart(6, '0')}`;

  return (
    <header className="flex w-full items-center gap-4 border-b border-slate-200 bg-white px-6 py-3 shadow-sm">
      <span className="text-sm font-semibold text-slate-800">Virtual Office</span>

      <div className="flex items-center gap-2 text-xs text-slate-500">
        <span
          className={`h-2 w-2 rounded-full ${isConnected ? 'bg-emerald-500' : 'bg-red-500'}`}
        />
        {isConnected ? 'Connected' : 'Disconnected'}
      </div>

      <span className="ml-auto text-xs text-slate-400">Move with WASD or arrow keys</span>

      <div className="flex items-center gap-2">
        <div
          className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold text-white"
          style={{ backgroundColor: avatarColorHex }}
        >
          {displayName.slice(0, 1).toUpperCase()}
        </div>
        <span className="text-sm text-slate-700">{displayName}</span>
      </div>
    </header>
  );
}
