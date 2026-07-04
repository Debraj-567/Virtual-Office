// Shared Express error handling: routes forward failures via next(err)/asyncHandler instead of
// each writing its own ad-hoc res.status(500) block.
import type { NextFunction, Request, RequestHandler, Response } from 'express';

// ─────────────────────────────────────────────────────────
// asyncHandler()
// Purpose: wraps an async Express route handler so a rejected promise reaches errorHandler()
// instead of becoming an unhandled rejection (Express 4 does not await route handlers itself).
// Reusability: generic wrapper — use for every async route handler across routes/.
// ─────────────────────────────────────────────────────────
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
): RequestHandler {
  return (req, res, next) => {
    fn(req, res, next).catch(next);
  };
}

// ─────────────────────────────────────────────────────────
// errorHandler()
// Purpose: single Express error-handling middleware, mounted once as the last app.use() — logs
// the error with context and returns a consistent JSON error shape instead of leaking a stack
// trace or crashing the process.
// Reusability: mounted once in index.ts; not intended to be called directly.
// ─────────────────────────────────────────────────────────
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  console.error('[express] unhandled route error', err);
  const message = err instanceof Error ? err.message : 'Internal server error';
  res.status(500).json({ error: message });
}
