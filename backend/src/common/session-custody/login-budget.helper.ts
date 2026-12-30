/**
 * BPA-SESSION-CUSTODY - login and ceremony budgets (FR-006). Pure, non-activating.
 *
 * The strict budget is keyed per (SUBMITTED IDENTIFIER, client address) pair
 * (stored only as a SHA-256 digest of the normalised identifier and address,
 * never raw), with a looser identifier-only ceiling across addresses, a coarse
 * per-address ceiling and a global login ceiling. Every number comes from an
 * environment variable (D3-SESSION-NAT-BUDGETS); there is no compiled default
 * except the ceiling multipliers below. Planning values (5 per 15 min per
 * pair, 60/min per address, 300/min global) are operator configuration.
 *
 * "No control may depend on the client address until the staging measurement
 * is recorded" was the first design; INV-SEC-123 replaces it: the per-address
 * ceiling is ENFORCED unless the runtime is an explicit development or test
 * one and no measurement id is recorded (an absent value fails closed to
 * enforcement).
 * Transition routes (current, csrf, refresh, logout) are keyed on the cookie
 * principal and are never address-limited (J-C22).
 *
 * Spec: features/feature-34-session-custody.md (FR-006, Abuse limits).
 */
import { createHash } from 'node:crypto';
import { isExplicitDevelopmentOrTest } from '../runtime-environment';
import { normalizeBudgetIdentifier } from './budget-identifier.helper';

/**
 * CTO-LOGIN-BUDGET-001: the strict budget is keyed on (identifier, client
 * address). Sign-in has no identifier-only multiple of it any more: addresses
 * the account has signed in from within the last 30 days (familiar, see
 * login-familiar-address.helper.ts) are governed by their pair budget alone,
 * and ALL other addresses together share ONE account-wide ceiling of
 * UNFAMILIAR_ACCOUNT_FAILURES_PER_DAY failed attempts per rolling 24 hours.
 *
 * "Rolling" is exact as a bound, not as a shape: the ceiling is counted in two
 * aligned half-day buckets and the SUM of the current and the previous bucket
 * may not exceed half the daily figure. Any 24 hours touch at most three
 * buckets, and each adjacent pair is capped at half, so no 24 hours can hold
 * more than UNFAMILIAR_ACCOUNT_FAILURES_PER_DAY admitted attempts (sustained
 * rate: half of it). A refused attempt is handed back, so only admitted ones
 * count. INV-SEC-252 also sub-limits each unfamiliar (identifier, address)
 * pair to at most five per adjacent bucket sum; one address cannot fill the
 * shared allowance by waiting for the short pair budget to reopen. Retry-After
 * reaches the first roll that actually opens a slot (possibly two rolls).
 *
 * Recovery issues e-mail, so its guard-level request ceiling stays a small
 * multiple of the per-address allowance (a request ceiling only: the mails
 * themselves are capped at the feature-42 issue limit per account).
 */
export const UNFAMILIAR_ACCOUNT_FAILURES_PER_DAY = 50;
export const UNFAMILIAR_ACCOUNT_DAY_SECONDS = 86_400;
export const UNFAMILIAR_ACCOUNT_BUCKETS = 2;
/**
 * The durable layer-2 account counter (password-login-budget.helper.ts) is a
 * BACKSTOP only: it sits behind layer 1, which admits strangers at most
 * UNFAMILIAR_ACCOUNT_FAILURES_PER_DAY per day, so strangers can never fill it
 * and a familiar address is never refused by it.
 */
export const LOGIN_IDENTIFIER_CEILING_MULTIPLIER = 20;
export const CEREMONY_IDENTIFIER_CEILING_MULTIPLIER = 4;

export type BudgetRouteClass = 'login' | 'ceremony' | 'transition';

const TRANSITION_ROUTES = new Set(['current', 'csrf', 'refresh', 'logout']);
const CEREMONY_ROUTES = new Set([
  'recovery',
  'setup',
  'verification',
  'mfa',
  'invitation',
]);

/** Classifies the last path segment of an /auth/session/* or ceremony route. */
export function classifyBudgetRoute(segment: string): BudgetRouteClass | null {
  if (segment === 'login') return 'login';
  if (TRANSITION_ROUTES.has(segment)) return 'transition';
  if (CEREMONY_ROUTES.has(segment)) return 'ceremony';
  return null;
}

export interface BudgetCeilings {
  /** Strict budget per (identifier, client address) pair. */
  readonly identifierLimit: number;
  /**
   * Account-wide ceiling. Sign-in: admitted failures from UNFAMILIAR addresses,
   * per two-bucket sum (limit is the cap of that sum). Ceremonies: requests
   * naming the identifier from every address, in one window.
   */
  readonly identifierCeilingLimit: number;
  /** Width of one ceiling bucket (sign-in: half a day; ceremony: the window). */
  readonly identifierCeilingWindowSeconds: number;
  /** 2 for the rolling sign-in ceiling, 1 for a single fixed window. */
  readonly identifierCeilingBuckets: 1 | 2;
  readonly identifierWindowSeconds: number;
  readonly addressLimitPerMinute: number;
  /** Login only; ceremonies have no global ceiling in the spec. */
  readonly globalLimitPerMinute: number | null;
}

export interface BudgetConfig {
  readonly login: BudgetCeilings | null;
  readonly ceremony: BudgetCeilings | null;
  /** Recorded LB-34 measurement id (enforces the address ceiling anywhere). */
  readonly addressMeasurementId: string | null;
  /**
   * The address ceiling is ENFORCED when a measurement id is recorded or the
   * runtime is not an explicit development/test one. A missing value fails
   * closed to enforcement; report-only exists only in development and test.
   */
  readonly addressEnforced: boolean;
  /** Variables that are missing or invalid (reported, never defaulted). */
  readonly unbound: readonly string[];
}

type Env = Record<string, string | undefined>;

function positive(env: Env, name: string, bad: string[]): number | null {
  const raw = env[name];
  if (raw === undefined || !/^[1-9][0-9]{0,8}$/.test(raw)) {
    bad.push(name);
    return null;
  }
  return Number(raw);
}

export function readBudgetConfig(env: Env): BudgetConfig {
  const bad: string[] = [];
  const li = positive(env, 'AUTH_LOGIN_IDENTIFIER_LIMIT', bad);
  const lw = positive(env, 'AUTH_LOGIN_IDENTIFIER_WINDOW_SECONDS', bad);
  const la = positive(env, 'AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE', bad);
  const lg = positive(env, 'AUTH_LOGIN_GLOBAL_LIMIT_PER_MINUTE', bad);
  const ci = positive(env, 'AUTH_CEREMONY_IDENTIFIER_LIMIT', bad);
  const cw = positive(env, 'AUTH_CEREMONY_IDENTIFIER_WINDOW_SECONDS', bad);
  const ca = positive(env, 'AUTH_CEREMONY_ADDRESS_LIMIT_PER_MINUTE', bad);
  const measurement = env.AUTH_BUDGET_ADDRESS_MEASUREMENT_ID;
  const measurementId =
    measurement && /^[A-Za-z0-9._:-]{1,100}$/.test(measurement)
      ? measurement
      : null;
  // INV-SEC-123: an address ceiling at or above the global ceiling lets one
  // address spend the whole platform budget; that is unconfigured.
  if (la && lg && la >= lg) bad.push('AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE');
  const loginOk = li && lw && la && lg && la < lg;
  return {
    login:
      loginOk && li && lw && la && lg
        ? {
            identifierLimit: li,
            identifierCeilingLimit: Math.floor(
              UNFAMILIAR_ACCOUNT_FAILURES_PER_DAY / UNFAMILIAR_ACCOUNT_BUCKETS,
            ),
            identifierCeilingWindowSeconds:
              UNFAMILIAR_ACCOUNT_DAY_SECONDS / UNFAMILIAR_ACCOUNT_BUCKETS,
            identifierCeilingBuckets: 2 as const,
            identifierWindowSeconds: lw,
            addressLimitPerMinute: la,
            globalLimitPerMinute: lg,
          }
        : null,
    ceremony:
      ci && cw && ca
        ? {
            identifierLimit: ci,
            identifierCeilingLimit: ci * CEREMONY_IDENTIFIER_CEILING_MULTIPLIER,
            identifierCeilingWindowSeconds: cw,
            identifierCeilingBuckets: 1 as const,
            identifierWindowSeconds: cw,
            addressLimitPerMinute: ca,
            globalLimitPerMinute: null,
          }
        : null,
    addressMeasurementId: measurementId,
    addressEnforced:
      measurementId !== null ||
      !isExplicitDevelopmentOrTest(env.NODE_ENV ?? '') ||
      env.VERCEL === '1' ||
      env.VERCEL_ENV !== undefined,
    unbound: bad,
  };
}

/**
 * The account-wide key of the sign-in ceiling for UNFAMILIAR addresses. It
 * is keyed by the normalised account only (never by an address).
 */
export function unfamiliarBudgetKey(submittedIdentifier: string): string {
  const digest = createHash('sha256')
    .update(normalizeBudgetIdentifier(submittedIdentifier))
    .digest('hex');
  return `budget:login:unfamiliar:${digest}`;
}

/** Normalised identifier digest: NFKC, trimmed, lower-cased, SHA-256 hex. */
export function identifierBudgetKey(
  routeClass: Exclude<BudgetRouteClass, 'transition'>,
  submittedIdentifier: string,
): string {
  const digest = createHash('sha256')
    .update(normalizeBudgetIdentifier(submittedIdentifier))
    .digest('hex');
  return `budget:${routeClass}:id:${digest}`;
}

export interface BudgetCounts {
  /** Attempts by this (identifier, address) pair in the window, including this one. */
  readonly identifier: number;
  /** Attempts naming this identifier from every address (0 when not yet charged). */
  readonly identifierCeiling?: number;
  /** Attempts from the address in the current minute, including this one. */
  readonly address: number;
  /** Global login attempts in the current minute, including this one. */
  readonly global: number;
}

export type BudgetVerdict =
  | { readonly allowed: true; readonly addressReportOnly: boolean }
  | {
      readonly allowed: false;
      readonly ceiling:
        | 'identifier'
        | 'identifier-ceiling'
        | 'address'
        | 'global'
        | 'unconfigured';
      readonly retryAfterSeconds: number | null;
    };

/**
 * Unconfigured budgets fail closed for login/ceremony routes: an operator who
 * has not set the variables gets a refusal, never an implicit default.
 */
export function evaluateBudget(
  routeClass: BudgetRouteClass,
  config: BudgetConfig,
  counts: BudgetCounts,
): BudgetVerdict {
  if (routeClass === 'transition') {
    return { allowed: true, addressReportOnly: true };
  }
  const c = routeClass === 'login' ? config.login : config.ceremony;
  if (!c) {
    return { allowed: false, ceiling: 'unconfigured', retryAfterSeconds: null };
  }
  // Narrow to wide (CTO-LOGIN-BUDGET-001): the first exhausted budget decides.
  if (counts.identifier > c.identifierLimit) {
    return {
      allowed: false,
      ceiling: 'identifier',
      retryAfterSeconds: c.identifierWindowSeconds,
    };
  }
  const enforceAddress = config.addressEnforced;
  if (enforceAddress && counts.address > c.addressLimitPerMinute) {
    return { allowed: false, ceiling: 'address', retryAfterSeconds: 60 };
  }
  if (
    counts.identifierCeiling !== undefined &&
    counts.identifierCeiling > c.identifierCeilingLimit
  ) {
    return {
      allowed: false,
      ceiling: 'identifier-ceiling',
      retryAfterSeconds: c.identifierCeilingWindowSeconds,
    };
  }
  if (
    c.globalLimitPerMinute !== null &&
    counts.global > c.globalLimitPerMinute
  ) {
    return { allowed: false, ceiling: 'global', retryAfterSeconds: 60 };
  }
  return { allowed: true, addressReportOnly: !enforceAddress };
}
