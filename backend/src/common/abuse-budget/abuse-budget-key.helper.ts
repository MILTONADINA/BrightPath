/**
 * Feature 55 FR-006 / FR-007 - server-side derivation of the layered budget
 * key for one HTTP request (pure: no I/O; caller passes `nowMs`).
 *
 * Nothing here trusts the client to choose a dimension: the origin is the
 * proxy-resolved `req.ip`, the principal and tenant come only from the
 * verified identity the auth guards attached, and the target is an OPAQUE
 * hash of one named request field (login identifier, integration type...).
 * The raw identifier never leaves this function.
 */
import { createHash } from 'crypto';
import type { AbuseBudgetConfig } from './abuse-budget.config';
import {
  normaliseIdentifier,
  type BudgetRequest,
} from './abuse-budget-policy.helper';

export const ABUSE_BUDGET_METADATA = 'bp:abuse-budget';

/** Where the guard reads the identifier the request names. */
export interface AbuseBudgetTargetField {
  source: 'body' | 'params' | 'query';
  field: string;
}

export interface AbuseBudgetOptions {
  /** Catalogued operation name in the versioned budget configuration. */
  operation: string;
  /** Request fields whose values together name the target. */
  target?: readonly AbuseBudgetTargetField[];
  /**
   * Qualify the target with the caller's tenant, so a provider target in one
   * tenant can never consume another tenant's budget (no cross-tenant lever).
   */
  tenantScopedTarget?: boolean;
  /**
   * The request IS the amplifying effect (a provider call with no silent
   * path): a suppress verdict must refuse the request instead of skipping
   * only a side effect.
   */
  denyWhenSuppressed?: boolean;
}

export interface BudgetHttpRequest {
  ip?: string;
  body?: unknown;
  params?: unknown;
  query?: unknown;
  user?: { sub?: unknown; tenant_id?: unknown } | null;
}

const MAX_TARGET_CHARS = 512;

function readField(
  req: BudgetHttpRequest,
  ref: AbuseBudgetTargetField,
): string | null {
  const bag = req[ref.source];
  if (!bag || typeof bag !== 'object') return null;
  const value = (bag as Record<string, unknown>)[ref.field];
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const text = normaliseIdentifier(String(value)).slice(0, MAX_TARGET_CHARS);
  return text.length > 0 ? text : null;
}

function nonEmpty(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/** Opaque target hash; null when the request names no target. */
export function opaqueTarget(
  req: BudgetHttpRequest,
  options: AbuseBudgetOptions,
): string | null {
  if (!options.target || options.target.length === 0) return null;
  const parts = options.target.map((ref) => readField(req, ref));
  if (parts.every((p) => p === null)) return null;
  const tenant = options.tenantScopedTarget
    ? (nonEmpty(req.user?.tenant_id) ?? 'no-tenant')
    : '';
  return createHash('sha256')
    .update(
      [
        'bp-abuse-target-v1',
        options.operation,
        tenant,
        ...parts.map((p) => p ?? ''),
      ].join('\u001f'),
    )
    .digest('hex');
}

/** Compose the budget request for one HTTP request (server-derived only). */
export function budgetRequestFromHttp(
  req: BudgetHttpRequest,
  options: AbuseBudgetOptions,
): BudgetRequest {
  return {
    operation: options.operation,
    origin: nonEmpty(req.ip) ?? 'unknown',
    principalId: nonEmpty(req.user?.sub),
    tenantId: nonEmpty(req.user?.tenant_id),
    targetIdentifier: opaqueTarget(req, options),
  };
}

/** Seconds until the operation's current window ends (>= 1). */
export function retryAfterSeconds(
  config: AbuseBudgetConfig,
  operation: string,
  nowMs: number,
): number {
  const windowSeconds = config.operations[operation]?.windowSeconds ?? 60;
  const size = windowSeconds * 1000;
  const remaining = size - (nowMs % size);
  return Math.max(1, Math.ceil(remaining / 1000));
}
