/**
 * Feature 55 FR-006 / FR-007 - layered abuse-budget key composition and
 * verdicts (pure: no I/O, caller passes `nowMs`).
 *
 * Layering rules (so neither a shared NAT nor a named victim becomes a
 * denial-of-service lever):
 * - an authenticated principal is metered by PRINCIPAL (and tenant where the
 *   operation declares a tenant budget), never by the shared origin, so 200
 *   staff behind one school NAT do not share one budget;
 * - an anonymous request is metered by ORIGIN with a NAT-sized limit;
 * - a TARGET (the identifier a request names, e.g. a recovery email) NEVER
 *   denies: exceeding it only suppresses the amplifying side effect (mail,
 *   SMS, provider call), so a victim's identifier never locks the victim;
 * - the ORIGIN+TARGET pair suppresses amplification and, for a
 *   credential-bearing operation (login), also denies - but only that one
 *   (address, identifier) pair. The attacker repeatedly naming a victim from
 *   one address is limited alone: the victim from any other address and every
 *   other identifier behind the same NAT keep working (FR-007);
 * - identifiers are hashed into opaque keys; raw values are never stored.
 */
import { createHash } from 'crypto';
import { normalizeBudgetIdentifier } from '../session-custody/budget-identifier.helper';
import type {
  AbuseBudgetConfig,
  BudgetDimension,
  BudgetOperationConfig,
} from './abuse-budget.config';

export interface BudgetRequest {
  operation: string;
  origin: string;
  principalId?: string | null;
  tenantId?: string | null;
  /** The identifier the request names (email, phone, account). Hashed. */
  targetIdentifier?: string | null;
  cost?: number; // justified: rate-limit budget units, not currency
}

export interface BudgetCheck {
  dimension: BudgetDimension;
  keyHash: string;
  limit: number;
  windowStartMs: number;
  windowSeconds: number;
  /** `deny` refuses the request; `suppress` only stops amplification. */
  effect: 'deny' | 'suppress';
  tenantId: string | null;
}

export interface BudgetVerdict {
  allowed: boolean;
  suppressAmplification: boolean;
  deniedDimension?: BudgetDimension;
  suppressedBy?: BudgetDimension[];
  configVersion: string;
}

export function normaliseIdentifier(value: string): string {
  return normalizeBudgetIdentifier(value);
}

/** Opaque key: the raw origin/principal/identifier never reaches storage. */
export function budgetKeyHash(
  operation: string,
  dimension: BudgetDimension,
  parts: readonly string[],
): string {
  return createHash('sha256')
    .update(['bp-abuse-v1', operation, dimension, ...parts].join('\u001f'))
    .digest('hex');
}

export function windowStart(nowMs: number, windowSeconds: number): number {
  const size = windowSeconds * 1000;
  return Math.floor(nowMs / size) * size;
}

/** Compose the layered checks for one request (empty for unknown ops). */
export function planBudgetChecks(
  config: AbuseBudgetConfig,
  request: BudgetRequest,
  nowMs: number,
): BudgetCheck[] {
  const op: BudgetOperationConfig | undefined =
    config.operations[request.operation];
  if (!op) return [];
  const start = windowStart(nowMs, op.windowSeconds);
  const target = request.targetIdentifier
    ? normaliseIdentifier(request.targetIdentifier)
    : null;
  const checks: BudgetCheck[] = [];
  const add = (
    dimension: BudgetDimension,
    parts: string[],
    effect: 'deny' | 'suppress',
    tenantId: string | null = null,
  ) => {
    const limit = op.limits[dimension];
    if (limit === undefined) return;
    checks.push({
      dimension,
      keyHash: budgetKeyHash(request.operation, dimension, parts),
      limit,
      windowStartMs: start,
      windowSeconds: op.windowSeconds,
      effect,
      tenantId,
    });
  };

  if (request.principalId) {
    add('principal', [request.principalId], 'deny', request.tenantId ?? null);
    if (request.tenantId)
      add('tenant', [request.tenantId], 'deny', request.tenantId);
  } else {
    add('origin', [request.origin], 'deny');
    if (target)
      add(
        'origin_target',
        [request.origin, target],
        op.credentialBearing ? 'deny' : 'suppress',
      );
  }
  if (target && op.amplifying)
    add('target', [target], 'suppress', request.tenantId ?? null);
  return checks;
}

/**
 * Verdict from the per-check reservation results (`true` = reserved within
 * its limit). Suppress checks never deny; a credential-bearing request is
 * never denied by the global target dimension, only by its own
 * (origin, target) pair.
 */
export function budgetVerdict(
  config: AbuseBudgetConfig,
  checks: readonly BudgetCheck[],
  reserved: readonly boolean[],
): BudgetVerdict {
  const suppressedBy: BudgetDimension[] = [];
  for (let i = 0; i < checks.length; i += 1) {
    if (reserved[i]) continue;
    if (checks[i].effect === 'deny') {
      return {
        allowed: false,
        suppressAmplification: true,
        deniedDimension: checks[i].dimension,
        configVersion: config.version,
      };
    }
    suppressedBy.push(checks[i].dimension);
  }
  return {
    allowed: true,
    suppressAmplification: suppressedBy.length > 0,
    ...(suppressedBy.length ? { suppressedBy } : {}),
    configVersion: config.version,
  };
}

/** Degraded mode: conservative per-origin cap, never unlimited. */
export function degradedVerdict(
  config: AbuseBudgetConfig,
  originCountInWindow: number,
): BudgetVerdict {
  const allowed = originCountInWindow <= config.degradedOriginCapPerWindow;
  return {
    allowed,
    suppressAmplification: true,
    ...(allowed ? {} : { deniedDimension: 'origin' as const }),
    configVersion: config.version,
  };
}
