// Tracks the shared Socket.io client's connection state as reactive React state.
import { useEffect, useState } from 'react';

import { socket } from '../lib/socket';

// ─────────────────────────────────────────────────────────
// useSocketConnection()
// Purpose: subscribes to the shared socket's connect/disconnect events and exposes the current
// connection state, so multiple components (Header, RightPanel) can show live status without
// each duplicating the same listener setup.
// Reusability: generic hook with no UI opinion — safe to call from any number of components
// simultaneously.
// ─────────────────────────────────────────────────────────
export function useSocketConnection(): boolean {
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

  return isConnected;
}
