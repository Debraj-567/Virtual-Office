// Single place that reads and validates process.env; fails fast at startup rather than deep in
// unrelated code later. Extended section-by-section as later features introduce new required vars.
import { fileURLToPath } from 'node:url';

import dotenv from 'dotenv';

// npm workspaces run this package's scripts with cwd set to server/, but the single .env file
// lives at the repo root (shared by client/server per .env.example) — resolve it explicitly
// rather than relying on dotenv's default cwd-relative lookup.
const repoRootEnvPath = fileURLToPath(new URL('../../../.env', import.meta.url));
dotenv.config({ path: repoRootEnvPath });

export interface Env {
  port: number;
  clientOrigin: string;
  livekitApiKey: string;
  livekitApiSecret: string;
  livekitWsUrl: string;
}

// ─────────────────────────────────────────────────────────
// requireEnv()
// Purpose: reads a required env var and throws immediately with a clear message if it's missing,
// rather than letting a route fail deep inside unrelated code later (e.g. a confusing LiveKit
// SDK error with no mention of the missing var).
// Reusability: internal helper for loadEnv(); not exported since all validation should happen
// once, at startup, through loadEnv().
// ─────────────────────────────────────────────────────────
function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required env var: ${name}. Check .env against .env.example.`);
  }
  return value;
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

  return {
    port,
    clientOrigin,
    livekitApiKey: requireEnv('LIVEKIT_API_KEY'),
    livekitApiSecret: requireEnv('LIVEKIT_API_SECRET'),
    livekitWsUrl: requireEnv('LIVEKIT_WS_URL'),
  };
}
