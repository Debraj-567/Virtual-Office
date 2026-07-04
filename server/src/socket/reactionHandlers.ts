// Handles Socket.io events for floating emoji reactions.
import type { Server, Socket } from 'socket.io';
import { ALLOWED_REACTION_EMOJIS } from 'shared/types';
import type { ReactionEmoji, ReactionPayload } from 'shared/types';

// ─────────────────────────────────────────────────────────
// registerReactionHandlers()
// Purpose: relays a reaction to every connected client after validating the emoji against a
// fixed allow-list (reactions carry no free text, so no sanitization is needed beyond this).
// Reusability: called once per socket connection from index.ts; not reusable beyond that.
// ─────────────────────────────────────────────────────────
export function registerReactionHandlers(io: Server, socket: Socket): void {
  socket.on('reaction.send', ({ emoji }: { emoji: ReactionEmoji }) => {
    if (!ALLOWED_REACTION_EMOJIS.includes(emoji)) {
      socket.emit('error', { message: 'Unsupported reaction emoji.' });
      return;
    }
    const payload: ReactionPayload = { userId: socket.id, emoji };
    io.emit('reaction.broadcast', payload);
  });
}
