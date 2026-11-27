/**
 * Feature 42 FR-011 / FR-018 / US-42.5: the portal half of the self-service
 * session list and revocation (backend group s42-backend-sessions-api).
 *
 * Routes (same-origin BFF, cookie + CSRF only, see bff-session-http.ts):
 * - GET  /api/v1/auth/web-session/sessions?limit=&cursor=
 *        -> { items: [{ revoke_ref, surface, device_class, last_active_hour, current }],
 *             next_cursor }
 * - POST /api/v1/auth/web-session/sessions/{revoke_ref}/revoke
 * - POST /api/v1/auth/web-session/sessions/revoke-all
 *   Both POSTs send `Idempotency-Key` plus a body `intent_id` (same value) and
 *   the `x-bp-csrf` proof. A lost response is retried once with the SAME
 *   intent, so a retry reconciles to the same revocation.
 *
 * Privacy (FR-011): every response is reduced to an allowlisted projection.
 * Device class and surface are mapped to a closed vocabulary (a raw user agent
 * a faulty server might echo is never kept), the time is truncated to the hour,
 * and the opaque `revoke_ref` is held only to address the revoke call: it is
 * never rendered. IP address, user agent, session ids and tokens are dropped.
 *
 * BP-SESSION-LIST-001 is disabled in FIRST_SCHOOL_PORTAL_V1: a disabled
 * response (501, `RELEASE.OPERATION.DISABLED`, or an absent route) yields the
 * `disabled` list state; revoke-all (BP-SESSION-REVOKE-001) is independent.
 *
 * FR-018: when the current session or all sessions are revoked (or the server
 * says this session is already gone), local private state is purged through
 * local-private-state.ts (which locks policy-required custody stores first,
 * custody-quarantine.ts) and the session client is reconciled so the cookie
 * and in-memory CSRF proof are cleared.
 */
import { bffRequest, newIntentId, type BffHttpResult, type FetchLike } from "./bff-session-http";
import { getBffSessionClient } from "./bff-session-client";
import { purgeLocalPrivateState, type PurgeReason } from "./local-private-state";

export const BFF_SESSIONS_MAX_LIMIT = 100;
export const BFF_SESSIONS_DEFAULT_LIMIT = 50;
export const RELEASE_OPERATION_DISABLED_CODE = "RELEASE.OPERATION.DISABLED";

export type BffDeviceClass = "desktop" | "mobile" | "tablet" | "unknown";
export type BffSessionSurface = "web" | "native" | "unknown";

/** Browser-safe projection of one session. `revokeRef` is never rendered. */
export interface BffSessionItem {
  revokeRef: string;
  surface: BffSessionSurface;
  deviceClass: BffDeviceClass;
  /** Truncated to the hour; null when absent or malformed. */
  lastActiveHour: Date | null;
  current: boolean;
}

export interface BffSessionPage {
  items: BffSessionItem[];
  nextCursor: string | null;
}

export type BffSessionListResult =
  | { kind: "ok"; page: BffSessionPage }
  | { kind: "disabled" }
  | { kind: "reauth" }
  | { kind: "denied" }
  | { kind: "throttled" }
  | { kind: "unavailable"; reason: "degraded" | "offline" | "error" };

export type BffSessionRevokeOutcome =
  | "revoked"
  /** Unknown or foreign reference (404): nothing is revealed about it. */
  | "not_found"
  | "disabled"
  /** The response was lost twice. */
  | "unconfirmed"
  | "denied"
  | "throttled"
  | "error";

export interface BffSessionRevokeResult {
  outcome: BffSessionRevokeOutcome;
  /** True when this browser's session ended and local private state was purged. */
  sessionEnded: boolean;
}

export interface BffSessionsClientDeps {
  fetch: FetchLike;
  /** Principal owning the local state (custody quarantine owner). */
  currentUserId: () => string | null;
  /** Purge permitted local private state; custody stores are locked, not discarded. */
  purge: (reason: PurgeReason, ownerUserId: string | null) => Promise<unknown>;
  /** Reconcile the cookie-backed session (clears cookie, CSRF proof, state). */
  reconcileEndedSession: () => Promise<unknown>;
}

const REVOKE_REF = /^[A-Za-z0-9_-]{16,128}$/;
const CURSOR = /^[A-Za-z0-9_.~-]{1,512}$/;
const DEVICE_CLASSES: ReadonlySet<string> = new Set(["desktop", "mobile", "tablet"]);
const SURFACES: ReadonlySet<string> = new Set(["web", "native"]);
const SURFACE_ALIASES: Readonly<Record<string, string>> = { portal: "web", device: "native" };

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/** `{ code }` or the `{ error: { code } }` envelope. */
export function errorCodeOf(body: unknown): string | null {
  const record = asRecord(body);
  if (!record) return null;
  if (typeof record.code === "string") return record.code;
  const nested = asRecord(record.error);
  return nested && typeof nested.code === "string" ? nested.code : null;
}

function isDisabled(result: BffHttpResult, plainNotFoundMeansDisabled: boolean): boolean {
  if (result.status === 501) return true;
  if (errorCodeOf(result.body) === RELEASE_OPERATION_DISABLED_CODE) return true;
  return plainNotFoundMeansDisabled && result.status === 404;
}

function coarseHour(value: unknown): Date | null {
  if (typeof value !== "string" || value.length > 40) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  parsed.setUTCMinutes(0, 0, 0);
  return parsed;
}

/** Allowlist projection of one list item; malformed items are dropped. */
export function parseSessionItem(value: unknown): BffSessionItem | null {
  const record = asRecord(value);
  if (!record) return null;
  // Backend WebNativeCredentialsSessionFactDto names (ref, deviceClass,
  // lastActiveHour, surface PORTAL|DEVICE) are canonical; the snake_case
  // spellings are accepted for the earlier draft contract.
  const ref = record.ref ?? record.revoke_ref;
  if (typeof ref !== "string" || !REVOKE_REF.test(ref)) return null;
  if (typeof record.current !== "boolean") return null;
  const rawDevice = record.deviceClass ?? record.device_class;
  const device = typeof rawDevice === "string" ? rawDevice.toLowerCase() : "";
  const rawSurface = typeof record.surface === "string" ? record.surface.toLowerCase() : "";
  const surface = SURFACE_ALIASES[rawSurface] ?? rawSurface;
  return {
    revokeRef: ref,
    surface: SURFACES.has(surface) ? (surface as BffSessionSurface) : "unknown",
    deviceClass: DEVICE_CLASSES.has(device) ? (device as BffDeviceClass) : "unknown",
    lastActiveHour: coarseHour(record.lastActiveHour ?? record.last_active_hour),
    current: record.current,
  };
}

/** Allowlist projection of a page (`{ items, next_cursor }`, optionally under `data`). */
export function parseSessionPage(body: unknown): BffSessionPage | null {
  let record = asRecord(body);
  if (record && !Array.isArray(record.items)) record = asRecord(record.data);
  if (!record || !Array.isArray(record.items)) return null;
  const items: BffSessionItem[] = [];
  for (const raw of record.items.slice(0, BFF_SESSIONS_MAX_LIMIT)) {
    const item = parseSessionItem(raw);
    if (item) items.push(item);
  }
  const cursor = record.next_cursor;
  const nextCursor = typeof cursor === "string" && CURSOR.test(cursor) ? cursor : null;
  return { items, nextCursor };
}

export function clampSessionsLimit(limit: number | undefined): number {
  if (limit === undefined || !Number.isFinite(limit)) return BFF_SESSIONS_DEFAULT_LIMIT;
  return Math.min(BFF_SESSIONS_MAX_LIMIT, Math.max(1, Math.trunc(limit)));
}

function revokeOutcomeFor(result: BffHttpResult): BffSessionRevokeOutcome {
  if (result.status >= 200 && result.status < 300) return "revoked";
  if (isDisabled(result, false)) return "disabled";
  if (result.status === 404) return "not_found";
  if (result.status === 403) return "denied";
  if (result.status === 429) return "throttled";
  return "error";
}

export class BffSessionsClient {
  #ending: Promise<BffSessionRevokeResult> | null = null;

  constructor(private readonly deps: BffSessionsClientDeps) {}

  async list(options: { cursor?: string | null; limit?: number } = {}): Promise<BffSessionListResult> {
    const params = new URLSearchParams({ limit: String(clampSessionsLimit(options.limit)) });
    if (options.cursor) {
      if (!CURSOR.test(options.cursor)) return { kind: "unavailable", reason: "error" };
      params.set("cursor", options.cursor);
    }
    const result = await bffRequest(this.deps.fetch, {
      method: "GET",
      path: `/sessions?${params.toString()}`,
    });
    if (result.status === 200) {
      const page = parseSessionPage(result.body);
      return page ? { kind: "ok", page } : { kind: "unavailable", reason: "error" };
    }
    if (isDisabled(result, true)) return { kind: "disabled" };
    if (result.status === 401) return { kind: "reauth" };
    if (result.status === 403) return { kind: "denied" };
    if (result.status === 429) return { kind: "throttled" };
    if (result.status === 0) return { kind: "unavailable", reason: "offline" };
    if (result.status >= 502 && result.status <= 504) return { kind: "unavailable", reason: "degraded" };
    return { kind: "unavailable", reason: "error" };
  }

  /** "Sign out this device" for one listed session. */
  revoke(item: Pick<BffSessionItem, "revokeRef" | "current">): Promise<BffSessionRevokeResult> {
    if (!REVOKE_REF.test(item.revokeRef)) {
      return Promise.resolve({ outcome: "not_found", sessionEnded: false });
    }
    const path = `/sessions/${encodeURIComponent(item.revokeRef)}/revoke`;
    if (!item.current) return this.#post(path, false);
    return this.#single(() => this.#post(path, true));
  }

  /** "Sign out everywhere": every session of this principal, this one included. */
  revokeAll(): Promise<BffSessionRevokeResult> {
    return this.#single(() => this.#post("/sessions/revoke-all", true));
  }

  #single(run: () => Promise<BffSessionRevokeResult>): Promise<BffSessionRevokeResult> {
    if (this.#ending) return this.#ending;
    const pending = run().finally(() => {
      if (this.#ending === pending) this.#ending = null;
    });
    this.#ending = pending;
    return pending;
  }

  async #post(path: string, endsThisSession: boolean): Promise<BffSessionRevokeResult> {
    const intentId = newIntentId();
    let result: BffHttpResult = { status: 0, body: null };
    for (let attempt = 0; attempt < 2; attempt++) {
      result = await bffRequest(this.deps.fetch, {
        method: "POST",
        path,
        csrf: true,
        body: { intent_id: intentId },
        idempotencyKey: intentId,
      });
      if (result.status !== 0) break;
    }
    // 401: this browser's session is already gone (revoked elsewhere): reconcile.
    if (result.status === 401) {
      await this.#endLocally();
      return { outcome: endsThisSession ? "revoked" : "error", sessionEnded: true };
    }
    const outcome: BffSessionRevokeOutcome =
      result.status === 0 ? "unconfirmed" : revokeOutcomeFor(result);
    if (endsThisSession && (outcome === "revoked" || outcome === "unconfirmed")) {
      // A lost response still purges: the server revoke is idempotent and the
      // reconcile below completes (or retries on next load) the end of session.
      await this.#endLocally();
      return { outcome, sessionEnded: true };
    }
    return { outcome, sessionEnded: false };
  }

  async #endLocally(): Promise<void> {
    const owner = this.deps.currentUserId();
    try {
      await this.deps.purge("revoked", owner);
    } finally {
      await this.deps.reconcileEndedSession().catch(() => undefined);
    }
  }
}

export function createBffSessionsClient(overrides: Partial<BffSessionsClientDeps> = {}): BffSessionsClient {
  return new BffSessionsClient({
    fetch: overrides.fetch ?? ((input, init) => globalThis.fetch(input, init)),
    currentUserId:
      overrides.currentUserId ??
      (() => {
        const state = getBffSessionClient().getState();
        return state.kind === "authenticated" ? state.principal.userId : null;
      }),
    purge:
      overrides.purge ?? ((reason, ownerUserId) => purgeLocalPrivateState({ reason, ownerUserId })),
    // logout() posts /logout (401 when already revoked = reconciled), clears
    // the CSRF proof, purges again and moves the session state out of
    // `authenticated`; a lost response is completed on the next load.
    reconcileEndedSession: overrides.reconcileEndedSession ?? (() => getBffSessionClient().logout()),
  });
}

let singleton: BffSessionsClient | null = null;

export function getBffSessionsClient(): BffSessionsClient {
  singleton ??= createBffSessionsClient();
  return singleton;
}
