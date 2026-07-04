// Express + HTTP server + Socket.io bootstrap — the single Node process entry point for the
// whole backend (no microservices, per PROTOTYPE_AGENT_TASKS.md Section 2).
import { createServer } from 'node:http';

import cors from 'cors';
import express from 'express';
import { Server } from 'socket.io';

import { loadEnv } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { createLivekitRouter } from './routes/livekit.js';
import { createRoomsRouter } from './routes/rooms.js';
import { registerPositionHandlers } from './socket/positionHandlers.js';
import { startProximityTick } from './socket/proximityHandlers.js';
import { registerReactionHandlers } from './socket/reactionHandlers.js';
import { registerRoomHandlers } from './socket/roomHandlers.js';

const env = loadEnv();

const app = express();
app.use(cors({ origin: env.clientOrigin }));
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/livekit', createLivekitRouter(env));
app.use('/api/rooms', createRoomsRouter(env));

// Must be mounted last: catches errors forwarded via next(err)/asyncHandler from any route above.
app.use(errorHandler);

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: env.clientOrigin },
});

io.on('connection', (socket) => {
  console.log(`[socket] client connected: ${socket.id}`);

  registerPositionHandlers(io, socket);
  registerRoomHandlers(io, socket);
  registerReactionHandlers(io, socket);

  socket.on('disconnect', (reason) => {
    console.log(`[socket] client disconnected: ${socket.id} (${reason})`);
  });
});

startProximityTick(io, env);

httpServer.listen(env.port, () => {
  console.log(`[server] listening on http://localhost:${env.port}`);
});
