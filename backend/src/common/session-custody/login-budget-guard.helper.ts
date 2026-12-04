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

async function hit(
  storage: ThrottlerStorage,
  key: string,
  windowMs: number,
  limit: number,
): Promise<number> {
  const record = await storage.increment(
    key,
    windowMs,
    limit,
    windowMs,
    LOGIN_BUDGET_THROTTLER,
  );
  return record.totalHits;
}

/**
 * Counts this attempt against the per-identifier, per-address and (login
 * only) global counters. An absent identifier counts 0 on that axis; the
 * request carries no credential the DTO would accept.
 */
export async function countBudgetAttempt(
  storage: ThrottlerStorage,
  routeClass: Exclude<BudgetRouteClass, 'transition'>,
  ceilings: BudgetCeilings,
  req: BudgetRequest,
): Promise<BudgetCounts> {
  const identifier = submittedIdentifier(req.body);
  const [identifierHits, addressHits, globalHits] = await Promise.all([
    identifier === null
      ? Promise.resolve(0)
      : hit(
          storage,
          identifierBudgetKey(routeClass, identifier),
          ceilings.identifierWindowSeconds * 1000,
          ceilings.identifierLimit,
        ),
    hit(
      storage,
      addressBudgetKey(routeClass, req),
      MINUTE_MS,
      ceilings.addressLimitPerMinute,
    ),
    ceilings.globalLimitPerMinute === null
      ? Promise.resolve(0)
      : hit(
          storage,
          GLOBAL_LOGIN_BUDGET_KEY,
          MINUTE_MS,
          ceilings.globalLimitPerMinute,
        ),
  ]);
  return {
    identifier: identifierHits,
    address: addressHits,
    global: globalHits,
  };
}

/** One fixed, identity-opaque refusal message for every exhausted ceiling. */
export const LOGIN_BUDGET_DENIED_MESSAGE =
  'Too many attempts. Wait a moment, then try again.';

export const LOGIN_BUDGET_UNCONFIGURED_MESSAGE =
  'Sign-in is temporarily unavailable. Please try again later.';
