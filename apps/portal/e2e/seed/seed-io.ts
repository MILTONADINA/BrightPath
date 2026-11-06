import { execFileSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { assertDbName, assertLocalHost, type LocalEnv } from './local-env';
import { q, requireUuid, uuidOrNull } from './sql-literal';
import { assertE2eEmail } from './tenant-scope';

export { q, requireUuid, uuidOrNull };

/**
 * Environment of the psql child: the caller's shell minus every PG* variable
 * (PGHOSTADDR, PGSERVICE, PGSSLMODE, PGHOST ... can redirect or reconfigure
 * the connection that the loopback allowlist validated), plus the password.
 */
export function psqlEnv(base: NodeJS.ProcessEnv, password: string): NodeJS.ProcessEnv {
  const kept = Object.fromEntries(Object.entries(base).filter(([k]) => !k.toUpperCase().startsWith('PG')));
  // PSQLRC does not start with PG but names a startup file that can \connect elsewhere.
  delete kept.PSQLRC;
  return { ...kept, PGPASSWORD: password };
}

/**
 * psql argv for the LOCAL database. `-X` skips ~/.psqlrc; the database name is
 * validated because libpq reads a name containing `=` as a connection string
 * that overrides `-h`.
 */
export function psqlArgs(dbUrl: string, statement: string): string[] {
  const url = new URL(dbUrl);
  return [
    '-X',
    '-h', url.hostname,
    '-p', url.port || '5432',
    '-U', decodeURIComponent(url.username),
    '-d', assertDbName(url.pathname.slice(1)),
    '-v', 'ON_ERROR_STOP=1',
    // -q: without it psql also prints the command tag ("DELETE 1") after a `returning` result.
    '-q', '-At', '-F', '\t',
    '-c', statement,
  ];
}

/** psql against the LOCAL database; used for bootstrap rows only. */
export function sql(env: LocalEnv, statement: string): string[][] {
  // Re-asserted here, not only at the entry points: every caller of sql() reaches psql through this line.
  assertLocalHost('Database', env.dbUrl);
  const url = new URL(env.dbUrl);
  const out = execFileSync('psql', psqlArgs(env.dbUrl, statement), {
    encoding: 'utf8',
    env: psqlEnv(process.env, decodeURIComponent(url.password)),
  });
  return parseRows(out);
}

/**
 * First column of the first row as a UUID, or undefined when there is no row.
 * A row whose value is not a UUID throws: ids read back from the database go
 * into later SQL literals and URL paths, so they are validated at the source.
 */
export function firstId(label: string, rows: string[][]): string | undefined {
  const value = rows[0]?.[0];
  return value === undefined ? undefined : requireUuid(label, value);
}

/**
 * Split `psql -At -F <tab>` output into rows. Empty lines are dropped, so a result whose only column is
 * NULL or '' yields no row: select such a column as a marker (see classSubjectSql) and use `returning`
 * only with a non-empty column such as `id`.
 *
 * Only line terminators are stripped: trimming each line would also remove a leading tab and shift every
 * column after an empty first column.
 */
export function parseRows(out: string): string[][] {
  return out
    .split('\n')
    .map((l) => l.replace(/\r$/, ''))
    .filter((l) => l.length > 0)
    .map((l) => l.split('\t'));
}

/**
 * Idempotency-Key for one POST /staff attempt. Without it the backend derives
 * the key from creator + email, so the failed attempt of an earlier run (a
 * resolved audit row) would block every retry and the seed would have to
 * delete audit rows. A fresh key per attempt gets a fresh saga row instead.
 */
export function provisioningKey(): string {
  return `e2e-roles-${randomUUID()}`;
}

export function newPassword(): string {
  return `Rp-${randomBytes(12).toString('base64url')}-9a`;
}

type Json = Record<string, unknown>;

export async function gotrue(env: LocalEnv, pathname: string, init: RequestInit & { key?: string }) {
  const key = init.key ?? env.serviceKey;
  assertLocalHost('Auth API', env.apiUrl);
  // A redirect could leave the loopback host that was just validated.
  const res = await fetch(env.apiUrl + pathname, {
    ...init,
    redirect: 'error',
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
  // GoTrue's answer reaches SQL literals and URL paths later: it is validated like a stored id.
  if (created.status === 200 && typeof created.body.id === 'string') return requireUuid('created auth user id', created.body.id);
  const found = lookupId(email);
  if (!found) throw new Error(`Could not create auth user (HTTP ${created.status}).`);
  // The id goes into a URL path below: a lookup result that is not a UUID must not reach it.
  const existingId = requireUuid('stored auth user id', found);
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
  extraHeaders: Record<string, string> = {},
): Promise<ApiResult> {
  assertLocalHost('Backend', env.backendUrl);
  const res = await fetch(`${env.backendUrl}/api/v1${route}`, {
    method,
    redirect: 'error',
    headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json', ...extraHeaders },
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
