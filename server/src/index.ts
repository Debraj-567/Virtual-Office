// Express + HTTP server + Socket.io bootstrap — the single Node process entry point for the
// whole backend (no microservices, per PROTOTYPE_AGENT_TASKS.md Section 2).
import { createServer } from 'node:http';

import cors from 'cors';
import express from 'express';
import { Server } from 'socket.io';

import { loadEnv } from './config/env.js';
import { registerPositionHandlers } from './socket/positionHandlers.js';

const env = loadEnv();

const app = express();
app.use(cors({ origin: env.clientOrigin }));
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: env.clientOrigin },
});

io.on('connection', (socket) => {
  console.log(`[socket] client connected: ${socket.id}`);

  registerPositionHandlers(io, socket);

  socket.on('disconnect', (reason) => {
    console.log(`[socket] client disconnected: ${socket.id} (${reason})`);
  });
});

httpServer.listen(env.port, () => {
  console.log(`[server] listening on http://localhost:${env.port}`);
});
