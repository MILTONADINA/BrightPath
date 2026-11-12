import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { isUniqueViolation, writeLifecycleAudit } from './tenancy-lifecycle-intent.helper';
import { restrictionCovers } from './tenant-restriction.helper';
import { suspensionCovers } from './entitlement-suspension.helper';

/**
 * Feature 36 FR-023 / FR-010 (BP-TENANT-RESTRICT-001, BP-SAAS-SUSPEND-001):
 * the CLOSED allowlist of retained path classes. At a restriction, suspension
 * or effective-cancellation boundary these stay available (least-privilege:
 * every other guard still applies) and every use is audited. Adding a class
 * here is a spec change, never a runtime option.
 */
export const LIFECYCLE_RETAINED_PATHS = [
  'security',
  'rights',
  'billing_dispute',
  'export',
  'reconciliation',
  'recovery',
  'safety',
] as const;
export type LifecycleRetainedPath = (typeof LIFECYCLE_RETAINED_PATHS)[number];

/**
 * Classes an already-initiated provider effect may continue on after the
 * boundary: dispute, export, safety and reconciliation only. A NEW effect is
 * never started.
 */
export const INITIATED_EFFECT_CONTINUATIONS: readonly LifecycleRetainedPath[] = [
  'billing_dispute',
  'export',
  'safety',
  'reconciliation',
];

export function isRetainedPath(value: unknown): value is LifecycleRetainedPath {
  return (LIFECYCLE_RETAINED_PATHS as readonly unknown[]).includes(value);
}

export type LifecycleBoundaryKind = 'restriction' | 'suspension' | 'cancellation';

export interface LifecycleBoundaryState {
  restrictions: Array<{ id: string; state: string; effective_at: Date; lift_effective_at: Date | null }>;
  suspensions: Array<{
    id: string;
    state: string;
    effective_at: Date;
    lift_effective_at: Date | null;
    mapped_operations: string[];
  }>;
  cancellation: { id: string; effective_at: Date } | null;
}

export type LifecycleBoundaryVerdict =
  | { verdict: 'allow' }
  | { verdict: 'allow_retained'; boundary: LifecycleBoundaryKind; boundaryId: string }
  | { verdict: 'deny'; boundary: LifecycleBoundaryKind; boundaryId: string; code: ErrorCode };

/** First active boundary at `at`, in precedence order restriction > cancellation > suspension. */
function activeBoundary(
  state: LifecycleBoundaryState,
  operationId: string,
  at: Date,
): { boundary: LifecycleBoundaryKind; boundaryId: string; code: ErrorCode } | null {
  const restriction = state.restrictions.find((r) => restrictionCovers(r, at));
  if (restriction) {
    return { boundary: 'restriction', boundaryId: restriction.id, code: ErrorCode.TENANT_RESTRICTED };
  }
  if (state.cancellation && state.cancellation.effective_at.getTime() <= at.getTime()) {
    return { boundary: 'cancellation', boundaryId: state.cancellation.id, code: ErrorCode.TENANT_SERVICE_CANCELLED };
  }
  const suspension = state.suspensions.find(
    (s) => suspensionCovers(s, at) && s.mapped_operations.includes(operationId),
  );
  if (suspension) {
    return { boundary: 'suspension', boundaryId: suspension.id, code: ErrorCode.ENTITLEMENT_OPERATION_SUSPENDED };
  }
  return null;
}

/**
 * Pure verdict. A restriction or effective cancellation stops every dependent
 * operation; a suspension stops only its mapped operations; a retained class
 * is never stopped by any of them. No boundary: allow.
 */
export function evaluateLifecycleBoundary(
  state: LifecycleBoundaryState,
  operation: { operationId: string; retained?: LifecycleRetainedPath },
  at: Date,
): LifecycleBoundaryVerdict {
  const hit = activeBoundary(state, operation.operationId, at);
  if (operation.retained) {
    return hit
      ? { verdict: 'allow_retained', boundary: hit.boundary, boundaryId: hit.boundaryId }
      : { verdict: 'allow' };
  }
  return hit ? { verdict: 'deny', ...hit } : { verdict: 'allow' };
}

/** Load the tenant's boundary facts (tenant-predicated, bounded). */
export async function loadLifecycleBoundaryState(
  db: Pick<Prisma.TransactionClient, 'tenant_restrictions' | 'entitlement_suspensions' | 'tenant_cancellations'>,
  tenantId: string,
): Promise<LifecycleBoundaryState> {
  const [restrictions, suspensions, cancellation] = await Promise.all([
    db.tenant_restrictions.findMany({
      where: { tenant_id: tenantId, state: { in: ['in_force', 'lifted'] } },
      orderBy: { effective_at: 'desc' },
      take: 50,
      select: { id: true, state: true, effective_at: true, lift_effective_at: true },
    }),
    db.entitlement_suspensions.findMany({
      where: { tenant_id: tenantId, state: { in: ['in_force', 'lifted'] } },
      orderBy: { effective_at: 'desc' },
      take: 50,
      select: { id: true, state: true, effective_at: true, lift_effective_at: true, mapped_operations: true },
    }),
    db.tenant_cancellations.findFirst({
      where: { tenant_id: tenantId, state: 'scheduled' },
      select: { id: true, effective_at: true },
    }),
  ]);
  return { restrictions, suspensions, cancellation };
}

/** Audited use of a retained path or a boundary denial; no request payload. */
export async function auditBoundaryDecision(
  tx: Prisma.TransactionClient,
  tenantId: string,
  actorUserId: string | null,
  operationId: string,
  verdict: Exclude<LifecycleBoundaryVerdict, { verdict: 'allow' }>,
): Promise<void> {
  await writeLifecycleAudit(tx, {
    tenantId,
    actorUserId,
    action: verdict.verdict === 'deny' ? 'LIFECYCLE_BOUNDARY_DENIED' : 'LIFECYCLE_RETAINED_PATH_USED',
    resourceType: verdict.boundary,
    resourceId: verdict.boundaryId,
    changes: { operation_id: operationId },
  });
}

/**
 * An effect already initiated with a provider when a boundary takes effect is
 * marked indeterminate (never cancelled, never deleted). Idempotent per
 * (tenant, effect_ref): a second mark returns the first. The returned
 * continuation list is the only work that effect may still do.
 */
export async function markInitiatedEffectIndeterminate(
  tx: Prisma.TransactionClient,
  m: {
    tenantId: string;
    boundary: LifecycleBoundaryKind;
    boundaryId: string;
    effectRef: string;
    effectClass: string;
  },
): Promise<{ markerId: string; continuations: readonly LifecycleRetainedPath[] }> {
  const existing = await tx.lifecycle_indeterminate_effects.findFirst({
    where: { tenant_id: m.tenantId, effect_ref: m.effectRef },
    select: { id: true },
  });
  if (existing) return { markerId: existing.id, continuations: INITIATED_EFFECT_CONTINUATIONS };
  try {
    const row = await tx.lifecycle_indeterminate_effects.create({
      data: {
        tenant_id: m.tenantId,
        boundary_kind: m.boundary,
        boundary_id: m.boundaryId,
        effect_ref: m.effectRef,
        effect_class: m.effectClass,
        state: 'indeterminate',
      },
      select: { id: true },
    });
    return { markerId: row.id, continuations: INITIATED_EFFECT_CONTINUATIONS };
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const twin = await tx.lifecycle_indeterminate_effects.findFirstOrThrow({
      where: { tenant_id: m.tenantId, effect_ref: m.effectRef },
      select: { id: true },
    });
    return { markerId: twin.id, continuations: INITIATED_EFFECT_CONTINUATIONS };
  }
}

/** Whether an initiated effect may run `retained` after the boundary. */
export function initiatedEffectMayContinue(retained: LifecycleRetainedPath | undefined): boolean {
  return !!retained && INITIATED_EFFECT_CONTINUATIONS.includes(retained);
}
