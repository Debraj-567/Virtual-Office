// Named constants for map dimensions, movement, and network rates — avoids magic numbers
// scattered across pixi/, hooks/, and state/.

export const MAP_WIDTH_PX = 1600;
export const MAP_HEIGHT_PX = 1200;
export const TILE_SIZE_PX = 64;

export const AVATAR_RADIUS_PX = 18;
export const PLAYER_SPEED_PX_PER_SEC = 220;

// Client sends position.update at this rate while moving, per PROTOTYPE_AGENT_TASKS.md Section B
// (15-20Hz).
export const POSITION_SEND_HZ = 18;
export const POSITION_SEND_INTERVAL_MS = 1000 / POSITION_SEND_HZ;

// Peer sprites interpolate toward the latest received sample over this window rather than
// snapping, masking the gap between server relay ticks.
export const INTERPOLATION_WINDOW_MS = 120;

// Must match server/src/socket/proximityHandlers.ts's PROXIMITY_RADIUS_PX — used client-side only
// to normalize distance into a 0-1 volume falloff curve, not to decide proximity membership
// (the server is the authority on who's "in range").
export const PROXIMITY_RADIUS_PX = 220;
