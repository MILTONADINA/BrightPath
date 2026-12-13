/**
 * BPA-SESSION-CUSTODY - request-side plumbing for the FR-006 login and ceremony
 * budget guard. The verdict logic stays in login-budget.helper.ts (reached only
 * through graph-session-custody-policy-helper.ts); this file reads the request
 * and talks to the durable ThrottlerStorage, nothing more.
 *
 * - The route class comes from the ROUTE TEMPLATE (never the raw URL, so a
 *   path parameter cannot impersonate a budget segment) and only for routes
 *   under the `auth` controller prefix: `/attendance/policies/current` or
 *   `/onboarding/setup` are not auth ceremonies.
 * - Every key is a SHA-256 digest: the submitted identifier never appears in a
 *   key or a log line, and neither does the client address.
 * - Counters live in the shared PostgresThrottlerStorage (serverless: no
 *   in-memory counter survives or aggregates across instances). A storage
 *   fault propagates as its own 503, never as an allow or a synthetic 429.
 *
 * Spec: features/feature-34-session-custody.md (FR-006, Abuse limits).
 */
import { createHash } from 'node:crypto';
import { clientAddressKey } from '../guards/client-address-key.helper';
import type { ThrottlerStorage } from '@nestjs/throttler';
import { recordCharge, type BudgetRank } from './budget-ledger.helper';
import { type RollingStorage } from './rolling-counter.helper';
import {
  chargeUnfamiliarCeilings,
  unfamiliarRetryAfter,
} from './unfamiliar-ceiling-helper';
import { normalizeBudgetIdentifier } from './budget-identifier.helper';
import {
  classifyBudgetRoute,
  identifierBudgetKey,
  type BudgetCeilings,
  type BudgetCounts,
  type BudgetRouteClass,
} from '../graph-session-custody-policy-helper';

/** Throttler name that namespaces every budget row in `rate_limit`. */
export const LOGIN_BUDGET_THROTTLER = 'login-budget';

/** Body fields that carry the submitted identifier, in precedence order. */
export const BUDGET_IDENTIFIER_FIELDS = [
  'email',
  'username',
  'identifier',
  'phone',
] as const;

/** Upper bound on an identifier we will hash (RFC 5321 path limit). */
const MAX_IDENTIFIER_LENGTH = 320;
const MINUTE_MS = 60_000;

export interface BudgetRequest {
  readonly route?: { readonly path?: unknown } | null;
  readonly path?: string;
  readonly url?: string;
  readonly body?: unknown;
  readonly ip?: string;
  readonly socket?: { readonly remoteAddress?: string } | null;
}

function templateSegments(req: BudgetRequest): string[] {
  const template =
    typeof req.route?.path === 'string'
      ? req.route.path
      : (req.path ?? req.url?.split('?')[0] ?? '');
  const segments = template.split('/').filter((s) => s.length > 0);
  if (segments[0] === 'api') segments.shift();
  if (segments[0] && /^v[0-9]+$/.test(segments[0])) segments.shift();
  return segments;
}

/** `auth/web-session/(recovery|setup)/*`: the link ceremonies of feature 42. */
const WEB_CEREMONY_FAMILIES = new Set(['recovery', 'setup']);
function isWebCeremonyTemplate(segments: readonly string[]): boolean {
  return (
    segments.length === 4 &&
    segments[1] === 'web-session' &&
    WEB_CEREMONY_FAMILIES.has(segments[2]) &&
    !segments[3].startsWith(':')
  );
}

/** Budget class of an `auth/...` route, else null (not a budgeted route). */
export function budgetRouteClassOf(
  req: BudgetRequest,
): BudgetRouteClass | null {
  const segments = templateSegments(req);
  if (segments.length < 2 || segments[0] !== 'auth') return null;
  const last = segments[segments.length - 1];
  if (last.startsWith(':')) return null;
  // The recovery and setup routes end in `start` / `complete`, so the last
  // segment alone leaves them unbudgeted (AUTH-014): classify by template.
  if (isWebCeremonyTemplate(segments)) return 'ceremony';
  return classifyBudgetRoute(last);
}

/**
 * The submitted identifier, read from the parsed JSON body. Guards run before
 * the ValidationPipe, so the value is type- and length-checked here; anything
 * else is "no identifier" and the DTO later rejects the request.
 */
export function submittedIdentifier(body: unknown): string | null {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return null;
  }
  const record = body as Record<string, unknown>;
  for (const field of BUDGET_IDENTIFIER_FIELDS) {
    const value = record[field];
    if (typeof value !== 'string') continue;
    const trimmed = value.trim();
    if (trimmed.length > 0 && trimmed.length <= MAX_IDENTIFIER_LENGTH) {
      return trimmed;
    }
  }
  return null;
}

/** The address Express derived under `trust proxy` (INV-SEC-051), digested. */
export function addressBudgetKey(
  routeClass: Exclude<BudgetRouteClass, 'transition'>,
  req: BudgetRequest,
): string {
  const address = clientAddressKey(req);
  const digest = createHash('sha256').update(address).digest('hex');
  return `budget:${routeClass}:addr:${digest}`;
}

export const GLOBAL_LOGIN_BUDGET_KEY = 'budget:login:global';

/** What one counter increment said: the count and the true time left. */
interface Hit {
  readonly total: number;
  readonly retryAfterSeconds: number;
}

/** A storage that can hand one charge back (floored at zero). */
type ReleasableStorage = ThrottlerStorage & {
  release?: (
    key: string,
    ttlMs: number,
    throttlerName: string,
    windowStart?: number,
  ) => Promise<void>;
};

async function hit(
  storage: ThrottlerStorage,
  req: object,
  rank: BudgetRank,
  key: string,
  windowMs: number,
  limit: number,
): Promise<Hit> {
  const record = await storage.increment(
    key,
    windowMs,
    limit,
    windowMs,
    LOGIN_BUDGET_THROTTLER,
  );
  const windowStart = (record as { windowStart?: number }).windowStart;
  const store = storage as ReleasableStorage;
  const release = store.release;
  if (release) {
    recordCharge(req, {
      rank,
      release: () =>
        release.call(store, key, windowMs, LOGIN_BUDGET_THROTTLER, windowStart),
    });
  }
  const remaining =
    record.isBlocked && record.timeToBlockExpire > 0
      ? record.timeToBlockExpire
      : record.timeToExpire;
  return {
    total: record.totalHits,
    retryAfterSeconds: Math.max(1, Math.ceil(remaining)),
  };
}

/** The (identifier, address) pair key: the strict, attacker-local budget. */
export function pairBudgetKey(
  routeClass: Exclude<BudgetRouteClass, 'transition'>,
  submitted: string,
  req: BudgetRequest,
): string {
  const digest = createHash('sha256')
    .update(normalizeBudgetIdentifier(submitted))
    .update('\u0000')
    .update(clientAddressKey(req))
    .digest('hex');
  return `budget:${routeClass}:pair:${digest}`;
}

export interface BudgetStep {
  readonly counts: BudgetCounts;
  /** True time left on the counter of the step that decided the verdict. */
  readonly retryAfterSeconds: number;
  /** A longer source sub-budget may decide before the account ceiling. */
  readonly windowSeconds?: number;
}

/**
 * Charges the attempt NARROW TO WIDE and stops at the first refusal
 * (CTO-LOGIN-BUDGET-001, INV-SEC-123): the (identifier, address) pair, then
 * the address, then the identifier-only ceiling, then the global ceiling. A
 * refused attempt therefore never consumes a budget wider than the one that
 * refused it. `verdictOf` is called after every step with the counts so far.
 * An absent identifier skips the pair and ceiling steps.
 */
export async function chargeBudgetAttempt(
  storage: ThrottlerStorage,
  routeClass: Exclude<BudgetRouteClass, 'transition'>,
  ceilings: BudgetCeilings,
  req: BudgetRequest,
  verdictOf: (counts: BudgetCounts) => { allowed: boolean },
): Promise<BudgetStep> {
  const identifier = submittedIdentifier(req.body);
  const idMs = ceilings.identifierWindowSeconds * 1000;
  let counts: BudgetCounts = { identifier: 0, address: 0, global: 0 };
  let retry = 1;
  let windowSeconds: number | undefined;
  const charge = async (
    rank: BudgetRank,
    key: string,
    windowMs: number,
    limit: number,
    into: (total: number) => Partial<BudgetCounts>,
  ): Promise<void> => {
    const h = await hit(storage, req, rank, key, windowMs, limit);
    retry = h.retryAfterSeconds;
    windowSeconds = undefined;
    counts = { ...counts, ...into(h.total) };
  };
  /**
   * The sign-in account ceiling (CTO-LOGIN-BUDGET-001): an address this
   * account has signed in from lately is governed by its pair budget alone;
   * every other address spends the one account-wide rolling ceiling. The
   * familiarity read happens for every identifier, known or not, so the
   * work and the answer do not depend on whether the account exists.
   */
  const chargeUnfamiliar = async (name: string): Promise<void> => {
    const store = storage as RollingStorage;
    const step = await chargeUnfamiliarCeilings(
      store,
      req,
      name,
      pairBudgetKey(routeClass, name, req),
      ceilings,
      LOGIN_BUDGET_THROTTLER,
    );
    if (!step) return;
    retry = step.retryAfterSeconds;
    windowSeconds = ceilings.identifierCeilingWindowSeconds * 2;
    counts = { ...counts, ...step.counts };
  };
  const steps: Array<() => Promise<void> | null> = [
    () =>
      identifier === null
        ? null
        : charge(
            'pair',
            pairBudgetKey(routeClass, identifier, req),
            idMs,
            ceilings.identifierLimit,
            (total) => ({ identifier: total }),
          ),
    () =>
      charge(
        'address',
        addressBudgetKey(routeClass, req),
        MINUTE_MS,
        ceilings.addressLimitPerMinute,
        (total) => ({ address: total }),
      ),
    () =>
      identifier === null
        ? null
        : ceilings.identifierCeilingBuckets === 2
          ? chargeUnfamiliar(identifier)
          : charge(
              'ceiling',
              identifierBudgetKey(routeClass, identifier),
              idMs,
              ceilings.identifierCeilingLimit,
              (total) => ({ identifierCeiling: total }),
            ),
    () =>
      ceilings.globalLimitPerMinute === null
        ? null
        : charge(
            'global',
            GLOBAL_LOGIN_BUDGET_KEY,
            MINUTE_MS,
            ceilings.globalLimitPerMinute,
            (total) => ({ global: total }),
          ),
  ];
  for (const step of steps) {
    const pending = step();
    if (pending === null) continue;
    await pending;
    if (!verdictOf(counts).allowed) {
      if (
        routeClass === 'login' &&
        identifier !== null &&
        windowSeconds === undefined &&
        (counts.identifier > ceilings.identifierLimit ||
          counts.address > ceilings.addressLimitPerMinute)
      ) {
        const opening = await unfamiliarRetryAfter(
          storage,
          req,
          identifier,
          pairBudgetKey(routeClass, identifier, req),
          ceilings,
          LOGIN_BUDGET_THROTTLER,
        );
        retry = Math.max(retry, opening);
      }
      break;
    }
  }
  return { counts, retryAfterSeconds: retry, windowSeconds };
}

/** One fixed, identity-opaque refusal message for every exhausted ceiling. */
export const LOGIN_BUDGET_DENIED_MESSAGE =
  'Too many attempts. Wait a moment, then try again.';

export const LOGIN_BUDGET_UNCONFIGURED_MESSAGE =
  'Sign-in is temporarily unavailable. Please try again later.';
