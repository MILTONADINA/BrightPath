/**
 * The signed-in principal's role names: ONE shared read per session.
 *
 * Local staging (03:15:40-03:15:51Z): one signed-in teacher's portal sent
 * GET /api/v1/auth/roles about sixteen times in ten seconds. The backend's
 * short throttler allows 5 per second per route per principal, so the burst
 * spent the budget and Caddy answered 429 `Retry-After-short`; the teacher's
 * next grade-draft save then failed on a throttle answer that had nothing to
 * do with that request.
 *
 * Every consumer (AuthorityContext, the onboarding check, analytics helpers,
 * the BFF provider) now reads through this module, so the session has one
 * answer:
 * - concurrent readers of one authority epoch share one in-flight request;
 * - that request settles into the session cache and is served to every later
 *   reader without another request;
 * - the cache belongs to the live principal plus its server assurance
 *   (`u1:aal1` -> `u1:aal2` on MFA elevation). A read for another identity is
 *   never served, and nothing here is persisted: sign-out clears the cache and
 *   a different principal starts a new epoch entry.
 * - `invalidateSessionRoles()` is the explicit eviction: sign-out, a principal
 *   change, a role-grant mutation, impersonation start/stop or an explicit
 *   refresh. A request already in flight is not forked: it is the newest read
 *   the session has, so a burst of invalidations cannot fan out into a second
 *   concurrent request.
 * - One 429 is retried once after the server-stated wait; a second 429 and any
 *   other failure are surfaced and never cached, so a later reader asks again.
 * - A response that belongs to a superseded epoch (an aal1 refusal landing
 *   after elevation) is discarded and the reader is answered by the current
 *   epoch instead.
 */
import { backendApi } from '@/lib/api/backendApi';
import { currentWebSessionPrincipal } from '@/lib/api/auth/web-session';
import { retryAfterHeaderOf, retryOnceWhenThrottled } from '@/lib/api/throttle-retry';

/** Role names exactly as the server sent them, plus its authority version. */
export interface SessionRoles {
  roles: string[];
  /** `v1:<64 hex>` when the server bound this read to an authority version. */
  authorityVersion: string | null;
  /**
   * ADR-006 / BP-ACCOUNT-MULTITENANT-001: the distinct leaf schools at which
   * the principal holds a current school role grant in the session tenant
   * (`grant_schools`). Empty when the server sent none.
   */
  grantSchools: string[];
}

/** A loader that returns any `/auth/roles` payload shape (see readRolesPayload). */
export type SessionRolesLoader = () => Promise<unknown>;

export interface SessionRolesReadOptions {
  /**
   * The identity the caller expects this answer for (the BFF provider's own
   * principal). It only ever names an identity the caller already holds; the
   * live principal still keys the shared entry whenever it matches.
   */
  subject?: string;
}

const AUTHORITY_VERSION_PATTERN = /^v1:[0-9a-f]{64}$/;
/** Bound on re-reads when the authority epoch keeps moving while in flight. */
const MAX_EPOCH_REISSUES = 2;

/**
 * A non-2xx `/auth/roles` answer: keeps the status, any error code, and the
 * server-stated Retry-After wait so a single 429 is retried after the seconds
 * the throttler actually named.
 */
export class SessionRolesHttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | null = null,
    readonly retryAfter: string | null = null,
  ) {
    super(`/auth/roles ${status}`);
    this.name = 'SessionRolesHttpError';
  }
}

function unwrap(payload: unknown): unknown {
  if (typeof payload === 'object' && payload !== null && 'data' in payload) {
    return (payload as { data: unknown }).data;
  }
  return payload;
}

function parseAuthorityVersion(value: unknown): string | null {
  return typeof value === 'string' && AUTHORITY_VERSION_PATTERN.test(value) ? value : null;
}

function roleNamesOf(rows: unknown): string[] {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row) => {
    if (typeof row === 'string') return row.trim() ? [row.trim()] : [];
    const role = (row as { role?: unknown } | null)?.role;
    return typeof role === 'string' && role.trim() ? [role.trim()] : [];
  });
}

function grantSchoolsOf(value: unknown): string[] {
  const raw = (value as { grant_schools?: unknown } | null)?.grant_schools;
  if (!Array.isArray(raw)) return [];
  const ids = raw.filter((id): id is string => typeof id === "string" && id.trim() !== "");
  return [...new Set(ids)];
}

/**
 * Normalize any `/auth/roles` answer into one shape: an array of role names,
 * possibly wrapped in `{ data: ... }`, with an optional `authorityVersion`
 * beside the rows. Only names are kept; aliasing stays with normalizeRoles.
 */
export function readRolesPayload(payload: unknown): SessionRoles {
  const value = unwrap(payload);
  const rows = Array.isArray(value) ? value : (value as { roles?: unknown } | null)?.roles;
  const version =
    parseAuthorityVersion((value as { authorityVersion?: unknown } | null)?.authorityVersion) ??
    parseAuthorityVersion((payload as { authorityVersion?: unknown } | null)?.authorityVersion);
  return {
    roles: roleNamesOf(rows),
    authorityVersion: version,
    grantSchools: Array.isArray(value) ? [] : grantSchoolsOf(value),
  };
}

async function errorCodeOf(response: Response): Promise<string | null> {
  try {
    const body = (await response.json()) as { error?: { code?: unknown } } | null;
    const code = body?.error?.code;
    return typeof code === 'string' ? code : null;
  } catch {
    return null;
  }
}

/**
 * The canonical read: the same-origin BFF cookie request, no Authorization
 * header and no provider token. `cache: 'no-store'` keeps a cookie-scoped
 * answer out of the HTTP cache.
 */
async function cookieRolesLoader(): Promise<unknown> {
  const apiBase = (backendApi.defaults?.baseURL ?? '/api/v1').replace(/\/$/, '');
  const response = await fetch(`${apiBase}/auth/roles`, {
    credentials: 'include',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new SessionRolesHttpError(
      response.status,
      await errorCodeOf(response),
      retryAfterHeaderOf(response.headers),
    );
  }
  return response.json();
}

interface RolesEntry {
  epoch: string;
  promise: Promise<SessionRoles>;
  /** True once settled: later readers are served without another request. */
  cached: boolean;
}

let entry: RolesEntry | null = null;

/**
 * The authority epoch a cached read belongs to. A live principal keys the
 * entry; `anonymous` never requests. An explicit subject keys its own entry so
 * a provider that holds the principal (but not the shared session state) can
 * still read, and can never be served another identity's answer.
 */
export function sessionRolesEpoch(subject?: string): string {
  const principal = currentWebSessionPrincipal();
  if (principal && (!subject || principal.userId === subject)) {
    return `${principal.userId}:${principal.assurance}`;
  }
  if (subject) return `subject:${subject}`;
  return "anonymous";
}

/**
 * Stop serving the cached roles (principal change, role grant, impersonation
 * start/stop, explicit refresh). A read already in flight is kept — see the
 * module comment.
 */
export function invalidateSessionRoles(): void {
  if (entry && entry.cached) entry = null;
}

/**
 * Drop the shared read entirely (sign-out, identity change): even an in-flight
 * read is abandoned so the next identity can never inherit it.
 */
export function resetSessionRoles(): void {
  entry = null;
}

/** Read the signed-in principal's roles, one request per session at most. */
export function readSessionRoles(
  load: SessionRolesLoader = cookieRolesLoader,
  options: SessionRolesReadOptions = {},
): Promise<SessionRoles> {
  return readInEpoch(load, options, 0);
}

function superseded(epoch: string, options: SessionRolesReadOptions, reissues: number): boolean {
  return reissues < MAX_EPOCH_REISSUES && sessionRolesEpoch(options.subject) !== epoch;
}

function startReading(epoch: string, load: SessionRolesLoader): RolesEntry {
  const started: RolesEntry = {
    epoch,
    cached: false,
    promise: Promise.resolve({ roles: [], authorityVersion: null, grantSchools: [] }),
  };
  started.promise = retryOnceWhenThrottled(async () => readRolesPayload(await load())).then(
    (snapshot) => {
      started.cached = true;
      return snapshot;
    },
    (error: unknown) => {
      // A failure is never cached: the next reader asks the server again.
      if (entry === started) entry = null;
      throw error;
    },
  );
  return started;
}

async function readInEpoch(
  load: SessionRolesLoader,
  options: SessionRolesReadOptions,
  reissues: number,
): Promise<SessionRoles> {
  const epoch = sessionRolesEpoch(options.subject);
  // No live principal: fail closed with no roles and no request at all.
  if (epoch === 'anonymous') return { roles: [], authorityVersion: null, grantSchools: [] };
  let current = entry;
  if (!current || current.epoch !== epoch) {
    current = startReading(epoch, load);
    entry = current;
  }
  let snapshot: SessionRoles;
  try {
    snapshot = await current.promise;
  } catch (error) {
    if (superseded(epoch, options, reissues)) {
      return readInEpoch(load, options, reissues + 1);
    }
    throw error;
  }
  if (superseded(epoch, options, reissues)) return readInEpoch(load, options, reissues + 1);
  return snapshot;
}
