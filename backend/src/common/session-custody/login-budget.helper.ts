/**
 * BPA-SESSION-CUSTODY - login and ceremony budgets (FR-006). Pure, non-activating.
 *
 * Budgets are keyed per SUBMITTED IDENTIFIER (stored only as a SHA-256 digest
 * of the normalised identifier, never raw), with a coarse per-address ceiling
 * and a global login ceiling. Every number comes from an environment variable
 * (D3-SESSION-NAT-BUDGETS); there is no compiled default. Planning values until
 * the LB-34 run (5 per 15 min per identifier, 60/min per address, 300/min
 * global) are operator configuration, not code.
 *
 * "No control may depend on the client address until the staging measurement
 * is recorded": the per-address ceiling is computed but ENFORCED only when
 * AUTH_BUDGET_ADDRESS_MEASUREMENT_ID names the recorded LB-34 measurement.
 * Transition routes (current, csrf, refresh, logout) are keyed on the cookie
 * principal and are never address-limited (J-C22).
 *
 * Spec: features/feature-34-session-custody.md (FR-006, Abuse limits).
 */
import { createHash } from 'node:crypto';
import { normalizeBudgetIdentifier } from './budget-identifier.helper';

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
  readonly identifierLimit: number;
  readonly identifierWindowSeconds: number;
  readonly addressLimitPerMinute: number;
  /** Login only; ceremonies have no global ceiling in the spec. */
  readonly globalLimitPerMinute: number | null;
}

export interface BudgetConfig {
  readonly login: BudgetCeilings | null;
  readonly ceremony: BudgetCeilings | null;
  /** Recorded LB-34 measurement id; null keeps address ceilings report-only. */
  readonly addressMeasurementId: string | null;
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
  return {
    login:
      li && lw && la && lg
        ? {
            identifierLimit: li,
            identifierWindowSeconds: lw,
            addressLimitPerMinute: la,
            globalLimitPerMinute: lg,
          }
        : null,
    ceremony:
      ci && cw && ca
        ? {
            identifierLimit: ci,
            identifierWindowSeconds: cw,
            addressLimitPerMinute: ca,
            globalLimitPerMinute: null,
          }
        : null,
    addressMeasurementId:
      measurement && /^[A-Za-z0-9._:-]{1,100}$/.test(measurement)
        ? measurement
        : null,
    unbound: bad,
  };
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
  /** Attempts in the current identifier window, including this one. */
  readonly identifier: number;
  /** Attempts from the address in the current minute, including this one. */
  readonly address: number;
  /** Global login attempts in the current minute, including this one. */
  readonly global: number;
}

export type BudgetVerdict =
  | { readonly allowed: true; readonly addressReportOnly: boolean }
  | {
      readonly allowed: false;
      readonly ceiling: 'identifier' | 'address' | 'global' | 'unconfigured';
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
  if (counts.identifier > c.identifierLimit) {
    return {
      allowed: false,
      ceiling: 'identifier',
      retryAfterSeconds: c.identifierWindowSeconds,
    };
  }
  if (
    c.globalLimitPerMinute !== null &&
    counts.global > c.globalLimitPerMinute
  ) {
    return { allowed: false, ceiling: 'global', retryAfterSeconds: 60 };
  }
  const enforceAddress = config.addressMeasurementId !== null;
  if (enforceAddress && counts.address > c.addressLimitPerMinute) {
    return { allowed: false, ceiling: 'address', retryAfterSeconds: 60 };
  }
  return { allowed: true, addressReportOnly: !enforceAddress };
}
