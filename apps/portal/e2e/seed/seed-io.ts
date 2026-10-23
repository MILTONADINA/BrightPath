import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import type { LocalEnv } from './local-env';
import { assertE2eEmail } from './tenant-scope';

/**
 * Environment of the psql child: the caller's shell minus every PG* variable
 * (PGHOSTADDR, PGSERVICE, PGSSLMODE, PGHOST ... can redirect or reconfigure
 * the connection that the loopback allowlist validated), plus the password.
 */
export function psqlEnv(base: NodeJS.ProcessEnv, password: string): NodeJS.ProcessEnv {
  const kept = Object.fromEntries(Object.entries(base).filter(([k]) => !k.toUpperCase().startsWith('PG')));
  return { ...kept, PGPASSWORD: password };
}

/** psql against the LOCAL database; used for bootstrap rows only. */
export function sql(env: LocalEnv, statement: string): string[][] {
  const url = new URL(env.dbUrl);
  const out = execFileSync(
    'psql',
    [
      '-h', url.hostname,
      '-p', url.port || '5432',
      '-U', decodeURIComponent(url.username),
      '-d', url.pathname.slice(1),
      '-v', 'ON_ERROR_STOP=1',
      '-At', '-F', '\t',
      '-c', statement,
    ],
    {
      encoding: 'utf8',
      env: psqlEnv(process.env, decodeURIComponent(url.password)),
    },
  );
  return parseRows(out);
}

/**
 * Split `psql -At -F <tab>` output into rows. Only line terminators are
 * stripped: trimming each line would also remove a leading tab and shift every
 * column after an empty first column.
 */
export function parseRows(out: string): string[][] {
  return out
    .split('\n')
    .map((l) => l.replace(/\r$/, ''))
    .filter((l) => l.length > 0)
    .map((l) => l.split('\t'));
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A UUID or a thrown error: an empty or malformed id must never reach a SQL literal. */
export function requireUuid(label: string, value: string | null | undefined): string {
  if (typeof value !== 'string' || !UUID.test(value)) {
    throw new Error(`${label} is not a UUID (got ${value === '' ? 'an empty string' : typeof value}).`);
  }
  return value;
}

/** `null` is the only way to write a tenant-wide row; an empty string throws. */
export function uuidOrNull(label: string, value: string | null): string {
  return value === null ? 'null' : `'${requireUuid(label, value)}'`;
}

export const q = (v: string): string => `'${v.replace(/'/g, "''")}'`;

export function newPassword(): string {
  return `Rp-${randomBytes(12).toString('base64url')}-9a`;
}

type Json = Record<string, unknown>;

export async function gotrue(env: LocalEnv, pathname: string, init: RequestInit & { key?: string }) {
  const key = init.key ?? env.serviceKey;
  const res = await fetch(env.apiUrl + pathname, {
    ...init,
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'content-type': 'application/json' },
  });
  return { status: res.status, body: (await res.json().catch(() => ({}))) as Json };
}

/** Create the auth user, or reset the password of the existing one. */
export async function ensureAuthUser(
  env: LocalEnv,
  email: string,
  password: string,
  lookupId: (email: string) => string | undefined = (e) => sql(env, `select id from auth.users where email = ${q(e)}`)[0]?.[0],
): Promise<string> {
  // Auth users are global: only the seed's own throw-away domain may be created or reset.
  assertE2eEmail(email);
  const created = await gotrue(env, '/auth/v1/admin/users', {
    method: 'POST',
    body: JSON.stringify({ email, password, email_confirm: true }),
  });
  if (created.status === 200 && typeof created.body.id === 'string') return created.body.id;
  const existingId = lookupId(email);
  if (!existingId) throw new Error(`Could not create auth user (HTTP ${created.status}).`);
  const updated = await gotrue(env, `/auth/v1/admin/users/${existingId}`, {
    method: 'PUT',
    body: JSON.stringify({ password, email_confirm: true }),
  });
  if (updated.status !== 200) throw new Error(`Could not reset auth user password (HTTP ${updated.status}).`);
  return existingId;
}

export async function signIn(env: LocalEnv, email: string, password: string): Promise<string> {
  const res = await gotrue(env, '/auth/v1/token?grant_type=password', {
    method: 'POST',
    key: env.anonKey,
    body: JSON.stringify({ email, password }),
  });
  if (res.status !== 200 || typeof res.body.access_token !== 'string') {
    throw new Error(`Sign-in failed for a seeded account (HTTP ${res.status}).`);
  }
  return res.body.access_token;
}

export type ApiResult = { status: number; body: unknown };

export async function api(
  env: LocalEnv,
  token: string,
  method: string,
  route: string,
  body?: unknown,
): Promise<ApiResult> {
  const res = await fetch(`${env.backendUrl}/api/v1${route}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let parsed: unknown = text;
  try { parsed = JSON.parse(text); } catch { /* non-JSON body */ }
  return { status: res.status, body: parsed };
}

/** Unwrap the ResponseInterceptor envelope `{success,data}`. */
export function dataOf<T = Json>(r: ApiResult): T {
  const b = r.body as { data?: unknown };
  return (b && typeof b === 'object' && 'data' in b ? b.data : r.body) as T;
}
