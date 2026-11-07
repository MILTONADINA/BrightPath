import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Local-only environment discovery for the per-role E2E suite.
 *
 * Everything here is read from the LOCAL Supabase stack (`supabase status`)
 * or from explicit env overrides, and every host is checked against a
 * loopback allowlist before anything is created. Secrets are returned to the
 * caller in memory only; nothing in this module prints them.
 */
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost']);

export type LocalEnv = {
  apiUrl: string;
  dbUrl: string;
  backendUrl: string;
  portalUrl: string;
  anonKey: string;
  serviceKey: string;
  publishableKey: string;
};

export function assertLocalHost(label: string, rawUrl: string): void {
  let host: string;
  try {
    host = new URL(rawUrl).hostname;
  } catch {
    throw new Error(`${label} is not a valid URL; refusing to run.`);
  }
  if (!LOCAL_HOSTS.has(host)) {
    throw new Error(
      `${label} host is "${host}"; the role E2E seed only runs against 127.0.0.1 or localhost.`,
    );
  }
}

/**
 * A loopback host does not make the endpoint local: an SSH tunnel or a TLS
 * forward to a hosted project also listens on 127.0.0.1. The local stack's
 * HTTP services are plain http, so `https:` on loopback is refused, and the
 * database must speak the postgres protocol. That the database and the Auth
 * API are the SAME stack is proven at runtime by `assertSameStack`
 * (backend-guard.ts) before any write.
 */
export function assertLocalEndpoint(label: string, rawUrl: string, protocols: readonly string[]): void {
  assertLocalHost(label, rawUrl);
  const protocol = new URL(rawUrl).protocol;
  if (!protocols.includes(protocol)) {
    throw new Error(`${label} uses "${protocol}"; the local stack only uses ${protocols.join(' or ')}. Refusing to run.`);
  }
}

const DB_NAME = /^[A-Za-z0-9_]+$/;

/**
 * libpq reads a database name containing `=` as a connection string that
 * overrides `-h`, so the host allowlist alone does not bind the connection.
 */
export function assertDbName(name: string): string {
  if (!DB_NAME.test(name)) throw new Error('Database name must match [A-Za-z0-9_]+; refusing to run.');
  return name;
}

function supabaseStatus(): Record<string, string> {
  const bin = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../node_modules/.bin/supabase');
  const raw = execFileSync(bin, ['status', '-o', 'env'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  const out: Record<string, string> = {};
  for (const line of raw.split('\n')) {
    const m = /^([A-Z_]+)="?(.*?)"?$/.exec(line.trim());
    if (m) out[m[1]] = m[2];
  }
  return out;
}

export function resolveLocalEnv(env: NodeJS.ProcessEnv = process.env): LocalEnv {
  const status = env.E2E_DB_URL ? {} : supabaseStatus();
  const dbUrl = env.E2E_DB_URL ?? status.DB_URL;
  const apiUrl = env.E2E_SUPABASE_URL ?? status.API_URL;
  const anonKey = env.E2E_SUPABASE_ANON_KEY ?? status.ANON_KEY;
  const serviceKey = env.E2E_SUPABASE_SERVICE_KEY ?? status.SERVICE_ROLE_KEY;
  if (!dbUrl || !apiUrl || !anonKey || !serviceKey) {
    throw new Error('Local Supabase stack is not running (supabase status returned no keys).');
  }
  const backendUrl = env.E2E_BACKEND_URL ?? 'http://127.0.0.1:3000';
  const portalUrl = env.APP_URL ?? 'http://localhost:8080';
  assertLocalEndpoint('Database', dbUrl, ['postgresql:', 'postgres:']);
  assertDbName(new URL(dbUrl).pathname.slice(1));
  assertLocalEndpoint('Supabase API', apiUrl, ['http:']);
  assertLocalEndpoint('Backend', backendUrl, ['http:']);
  assertLocalEndpoint('Portal', portalUrl, ['http:']);
  return {
    apiUrl,
    dbUrl,
    backendUrl,
    portalUrl,
    anonKey,
    serviceKey,
    publishableKey: env.E2E_SUPABASE_PUBLISHABLE_KEY ?? status.PUBLISHABLE_KEY ?? anonKey,
  };
}
