/**
 * Single-flight reads of the signed-in user's own profile and roles.
 *
 * List A run-5 (local staging): after the sign-in MFA challenge the portal
 * sent GET /users/me/profile and /auth/roles about six times within one
 * second (REFRESHED probes, refreshUserData, Fragment-key remounts and the
 * remounted onboarding check each started their own read). The backend short
 * throttler allows 5 per second per route per user, so one read was refused
 * with 429. The throttle is a security control; the portal must not burst.
 *
 * - Concurrent readers of one resource in one authority epoch share a single
 *   in-flight request.
 * - The authority epoch is the live web-session principal plus its server
 *   assurance (`u1:aal1` -> `u1:aal2` on MFA elevation). A read never joins a
 *   request that was issued under another epoch.
 * - `freshSince` (explicit refresh): only a request started at or after that
 *   instant may be shared, so a reload after a server-side change never
 *   reuses a response requested before it.
 * - `reuseSettledMs` (passive mount readers): a successful response of the
 *   same epoch settled within that window is reused instead of re-requested.
 *   Pollers and explicit reloads never pass it.
 * - `subject` (the user id the caller expects) is part of the sharing key, so
 *   a load for another identity never receives this identity's answer.
 * - A response that belongs to a superseded epoch is discarded and the reader
 *   is answered by a read of the current epoch (never an error state).
 */
import { currentWebSessionPrincipal } from "@/lib/api/auth/web-session";
import { backendApi } from "@/lib/api/backendApi";

export type UserDataResource = "profile" | "roles" | "roles-api";

export interface UserDataReadOptions {
  /** Share only a request started at or after this epoch-ms instant. */
  freshSince?: number;
  /** Reuse a successful same-epoch response settled within this many ms. */
  reuseSettledMs?: number;
  /** The user id the caller expects the answer for; part of the sharing key. */
  subject?: string;
}

/** One throttle window: remount bursts collapse, later reads are fresh. */
export const PASSIVE_REUSE_MS = 1000;
/** Bound on re-reads when the epoch keeps moving while a read is in flight. */
const MAX_EPOCH_REISSUES = 2;

interface Entry {
  epoch: string;
  startedAt: number;
  settledAt: number | null;
  promise: Promise<unknown>;
}

const entries = new Map<UserDataResource, Entry>();

/** The authority epoch reads are issued under: identity plus server assurance. */
export function authorityEpoch(): string {
  const principal = currentWebSessionPrincipal();
  return principal ? `${principal.userId}:${principal.assurance}` : "anonymous";
}

/** Drop every shared read (identity change, sign-out, tests). */
export function resetUserDataReads(): void {
  entries.clear();
}

function reusable(entry: Entry | undefined, epoch: string, options: UserDataReadOptions): entry is Entry {
  if (!entry || entry.epoch !== epoch) return false;
  if (entry.startedAt < (options.freshSince ?? 0)) return false;
  if (entry.settledAt === null) return true;
  return Date.now() - entry.settledAt < (options.reuseSettledMs ?? 0);
}

function start(resource: UserDataResource, epoch: string, load: () => Promise<unknown>): Entry {
  const entry: Entry = { epoch, startedAt: Date.now(), settledAt: null, promise: Promise.resolve() };
  entry.promise = load().then(
    (value) => {
      entry.settledAt = Date.now();
      return value;
    },
    (error: unknown) => {
      // A failure is never reused: the next reader asks the server again.
      if (entries.get(resource) === entry) entries.delete(resource);
      throw error;
    },
  );
  entries.set(resource, entry);
  return entry;
}

function sharingKey(options: UserDataReadOptions): string {
  return options.subject ? `${authorityEpoch()}|${options.subject}` : authorityEpoch();
}

async function readInEpoch<T>(
  resource: UserDataResource,
  load: () => Promise<T>,
  options: UserDataReadOptions,
  reissues: number,
): Promise<T> {
  const epoch = sharingKey(options);
  const existing = entries.get(resource);
  const entry = reusable(existing, epoch, options) ? existing : start(resource, epoch, load);
  // An answer to a request issued under a superseded epoch (e.g. an aal1 403
  // landing after MFA elevation) is discarded, never applied or surfaced as an
  // error: the reader is answered by the current epoch's read instead.
  const superseded = () => reissues < MAX_EPOCH_REISSUES && sharingKey(options) !== epoch;
  let value: unknown;
  try {
    value = await entry.promise;
  } catch (error) {
    if (superseded()) return readInEpoch(resource, load, options, reissues + 1);
    throw error;
  }
  if (superseded()) return readInEpoch(resource, load, options, reissues + 1);
  return value as T;
}

/** Read `resource` through the shared single-flight entry for the current epoch. */
export function readUserData<T>(
  resource: UserDataResource,
  load: () => Promise<T>,
  options: UserDataReadOptions = {},
): Promise<T> {
  return readInEpoch(resource, load, options, 0);
}

/** GET /auth/roles role names (analytics API surface), single-flight per epoch. */
export async function fetchUserRoles(
  userId?: string,
  readOptions: UserDataReadOptions = {},
): Promise<string[]> {
  const read = async () => (await backendApi.get<{ roles: string[] }>("/auth/roles")).data;
  const data = await readUserData("roles-api", read, { ...readOptions, subject: userId });
  return data.roles || [];
}

/** GET /users/me/profile (raw payload), shared by AuthContext and onboarding. */
export function readOwnProfile<T>(options: UserDataReadOptions = {}): Promise<T | null> {
  return readUserData(
    "profile",
    async () => (await backendApi.get<T | null>("/users/me/profile")).data,
    options,
  );
}
