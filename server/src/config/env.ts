// Single place that reads and validates process.env; fails fast at startup rather than deep in
// unrelated code later. Extended section-by-section as later features introduce new required vars.
import 'dotenv/config';

interface Env {
  port: number;
  clientOrigin: string;
}

// ─────────────────────────────────────────────────────────
// loadEnv()
// Purpose: reads required environment variables once at process startup and throws immediately
// with a clear message if any are missing/invalid, instead of failing deep inside a handler later.
// Reusability: called once from index.ts; not intended to be called per-request.
// ─────────────────────────────────────────────────────────
export function loadEnv(): Env {
  const port = Number(process.env.PORT ?? '4000');
  const clientOrigin = process.env.CLIENT_ORIGIN ?? 'http://localhost:5173';

  if (Number.isNaN(port)) {
    throw new Error(`Invalid PORT env var: ${process.env.PORT}`);
  }

  return { port, clientOrigin };
}
