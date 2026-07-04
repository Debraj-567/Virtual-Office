// Root app component. In Section A this only proves the Socket.io round trip works; later
// sections replace this with routing to LoginPage/OfficePage/AdminPage.
import { useEffect, useState } from 'react';

import { socket } from './lib/socket';

// ─────────────────────────────────────────────────────────
// App()
// Purpose: top-level component; currently renders a connection-status indicator driven by the
// shared socket instance.
// Reusability: not reusable — this is the single root component, replaced/extended as later
// sections add pages/routing.
// ─────────────────────────────────────────────────────────
function App() {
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

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-900 text-slate-100">
      <div className="flex items-center gap-3 rounded-lg bg-slate-800 px-6 py-4 shadow-lg">
        <span
          className={`h-3 w-3 rounded-full ${isConnected ? 'bg-emerald-500' : 'bg-red-500'}`}
        />
        <span>{isConnected ? 'Connected to server' : 'Disconnected from server'}</span>
      </div>
    </div>
  );
}

export default App;
