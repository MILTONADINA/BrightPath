import { UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import type { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import {
  isUniqueViolation,
  writeLifecycleAudit,
} from './tenancy-lifecycle-intent.helper';
import { restrictionCovers } from './tenant-restriction.helper';
import { suspensionCovers } from './entitlement-suspension.helper';
import {
  assertTenantActive,
  type TenantLifecycleState,
} from '../auth/tenant-active.guard';
import {
  resolveAuthenticatedPrincipal,
  unverifiable,
} from '../common/guards/subscription-tenant-resolver';
import {
  impersonationTokenFromRequest,
  shouldApplyImpersonation,
} from '../auth/impersonation-context.helper';
import type {
  RetainedPath,
  RetainedPathGrantPort,
  RetainedPathPolicyPort,
} from './revocation-effect.helper';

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
export const INITIATED_EFFECT_CONTINUATIONS: readonly LifecycleRetainedPath[] =
  ['billing_dispute', 'export', 'safety', 'reconciliation'];

export function isRetainedPath(value: unknown): value is LifecycleRetainedPath {
  return (LIFECYCLE_RETAINED_PATHS as readonly unknown[]).includes(value);
}

export type LifecycleBoundaryKind =
  'restriction' | 'suspension' | 'cancellation';

export interface LifecycleBoundaryState {
  /**
   * The tenant's own lifecycle flag (tenants.status) as authentication carried
   * it. 'restricted' / 'suspended' stop EVERY non-retained operation of the
   * tenant: these tenants were refused authentication outright before feature
   * 36 and must not gain any dependent access from being let in.
   */
  tenantLifecycle?: TenantLifecycleState;
  restrictions: Array<{
    id: string;
    state: string;
    effective_at: Date;
    lift_effective_at: Date | null;
  }>;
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
  | {
      verdict: 'allow_retained';
      boundary: LifecycleBoundaryKind;
      boundaryId: string;
    }
  | {
      verdict: 'deny';
      boundary: LifecycleBoundaryKind;
      boundaryId: string;
      code: ErrorCode;
    };

/**
 * First active boundary at `at`, in precedence order tenant flag > restriction
 * > cancellation > suspension. `operationId` is undefined for a route that
 * carries no @LifecycleBoundary marker: an unclassified authenticated route is
 * treated as dependent (deny by default) under a tenant-wide boundary, and is
 * never "mapped" by an entitlement suspension (FR-010 stops only mapped ops).
 */
function activeBoundary(
  state: LifecycleBoundaryState,
  operationId: string | undefined,
  at: Date,
  tenantId?: string,
): {
  boundary: LifecycleBoundaryKind;
  boundaryId: string;
  code: ErrorCode;
} | null {
  if (state.tenantLifecycle === 'restricted') {
    return {
      boundary: 'restriction',
      boundaryId: tenantId ?? 'tenant',
      code: ErrorCode.TENANT_RESTRICTED,
    };
  }
  if (state.tenantLifecycle === 'suspended') {
    return {
      boundary: 'suspension',
      boundaryId: tenantId ?? 'tenant',
      code: ErrorCode.TENANT_SUSPENDED,
    };
  }
  const restriction = state.restrictions.find((r) => restrictionCovers(r, at));
  if (restriction) {
    return {
      boundary: 'restriction',
      boundaryId: restriction.id,
      code: ErrorCode.TENANT_RESTRICTED,
    };
  }
  if (
    state.cancellation &&
    state.cancellation.effective_at.getTime() <= at.getTime()
  ) {
    return {
      boundary: 'cancellation',
      boundaryId: state.cancellation.id,
      code: ErrorCode.TENANT_SERVICE_CANCELLED,
    };
  }
  if (operationId === undefined) return null;
  const suspension = state.suspensions.find(
    (s) => suspensionCovers(s, at) && s.mapped_operations.includes(operationId),
  );
  if (suspension) {
    return {
      boundary: 'suspension',
      boundaryId: suspension.id,
      code: ErrorCode.ENTITLEMENT_OPERATION_SUSPENDED,
    };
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
  operation: { operationId?: string; retained?: LifecycleRetainedPath },
  at: Date,
  tenantId?: string,
): LifecycleBoundaryVerdict {
  const hit = activeBoundary(state, operation.operationId, at, tenantId);
  if (operation.retained) {
    return hit
      ? {
          verdict: 'allow_retained',
          boundary: hit.boundary,
          boundaryId: hit.boundaryId,
        }
      : { verdict: 'allow' };
  }
  return hit ? { verdict: 'deny', ...hit } : { verdict: 'allow' };
}

/** Load the tenant's boundary facts (tenant-predicated, bounded). */
export async function loadLifecycleBoundaryState(
  db: Pick<
    Prisma.TransactionClient,
    'tenant_restrictions' | 'entitlement_suspensions' | 'tenant_cancellations'
  >,
  tenantId: string,
): Promise<LifecycleBoundaryState> {
  const [restrictions, suspensions, cancellation] = await Promise.all([
    db.tenant_restrictions.findMany({
      where: { tenant_id: tenantId, state: { in: ['in_force', 'lifted'] } },
      orderBy: { effective_at: 'desc' },
      take: 50,
      select: {
        id: true,
        state: true,
        effective_at: true,
        lift_effective_at: true,
      },
    }),
    db.entitlement_suspensions.findMany({
      where: { tenant_id: tenantId, state: { in: ['in_force', 'lifted'] } },
      orderBy: { effective_at: 'desc' },
      take: 50,
      select: {
        id: true,
        state: true,
        effective_at: true,
        lift_effective_at: true,
        mapped_operations: true,
      },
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
    action:
      verdict.verdict === 'deny'
        ? 'LIFECYCLE_BOUNDARY_DENIED'
        : 'LIFECYCLE_RETAINED_PATH_USED',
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
): Promise<{
  markerId: string;
  continuations: readonly LifecycleRetainedPath[];
}> {
  const existing = await tx.lifecycle_indeterminate_effects.findFirst({
    where: { tenant_id: m.tenantId, effect_ref: m.effectRef },
    select: { id: true },
  });
  if (existing)
    return {
      markerId: existing.id,
      continuations: INITIATED_EFFECT_CONTINUATIONS,
    };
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
export function initiatedEffectMayContinue(
  retained: LifecycleRetainedPath | undefined,
): boolean {
  return !!retained && INITIATED_EFFECT_CONTINUATIONS.includes(retained);
}

/* ------------------------------------------------------------------------ */
/* Retained-path authorization at the boundary (FR-004 / FR-023).           */
/* ------------------------------------------------------------------------ */

/**
 * Lifecycle retained class -> FR-004 retained-path catalogue entry whose
 * policy and grant must BOTH authorize the use. `security` has no catalogue
 * entry yet (open question O-36-SEC-RETAINED), so it maps to null and is
 * refused: a missing mapping never widens access.
 */
export const RETAINED_CLASS_TO_CATALOGUE: Readonly<
  Record<LifecycleRetainedPath, RetainedPath | null>
> = {
  security: null,
  rights: 'LEGAL_RIGHTS',
  billing_dispute: 'DISPUTE_CORRECTION',
  export: 'LEGAL_RIGHTS',
  reconciliation: 'RECONCILIATION',
  recovery: 'RECOVERY',
  safety: 'SAFETY',
};

/**
 * A retained class is usable at an active boundary only while an approved,
 * unexpired retained-path policy exists for the tenant AND the actor holds the
 * separate grant for that path. Both defaults (NoRetainedPathPolicy,
 * DenyAllRetainedPathGrants) answer no, so every retained path stays closed
 * until the owner approves a policy source (LB-08-RETENTION, OWNER-GRANT-001).
 * Any port failure is a refusal (fail closed).
 */
export async function retainedUseAuthorized(
  deps: { policy: RetainedPathPolicyPort; grants: RetainedPathGrantPort },
  use: {
    tenantId: string;
    actorUserId: string | null;
    retained: LifecycleRetainedPath;
  },
  now: Date,
): Promise<boolean> {
  const path = RETAINED_CLASS_TO_CATALOGUE[use.retained];
  if (!path || !use.actorUserId) return false;
  try {
    const policy = await deps.policy.activePolicy(use.tenantId, path);
    if (!policy || policy.purpose !== path) return false;
    if (
      !(policy.retain_until instanceof Date) ||
      policy.retain_until.getTime() <= now.getTime()
    ) {
      return false;
    }
    return (
      (await deps.grants.isGranted(use.actorUserId, use.tenantId, path)) ===
      true
    );
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------------ */
/* Principal resolution for the global boundary guards.                     */
/* ------------------------------------------------------------------------ */

/**
 * The verified principal a global boundary guard evaluates. Global APP_GUARDs
 * run BEFORE the controller-scoped SupabaseGuard, so `request.user` is usually
 * absent; like SubscriptionGuard and MfaPolicyGuard, the principal is then
 * resolved from the single per-request bearer verification and the tenant
 * from the principal's own profile row, never from a header, query or body.
 */
export interface BoundaryPrincipal {
  userId: string;
  tenantId: string | null;
  lifecycle: TenantLifecycleState | undefined;
}

export interface BoundaryPrincipalRequest {
  user?: {
    sub?: string;
    userId?: string;
    tenant_id?: string | null;
    tenant_lifecycle?: TenantLifecycleState;
  };
  headers?: unknown;
  originalUrl?: string;
  url?: string;
}

const PRINCIPAL_MEMO = Symbol('tenancyLifecycleBoundaryPrincipal');

type MemoRequest = BoundaryPrincipalRequest & {
  [PRINCIPAL_MEMO]?: Promise<BoundaryPrincipal | null>;
};

export type BoundaryPrincipalDb = Pick<
  PrismaService,
  'profiles' | 'tenants' | '$queryRaw'
>;

/**
 * Resolve once per request (memoized on the request object, so the two
 * boundary guards share one profile and one tenant read).
 *
 * - No bearer: null. The route is public or the controller guard refuses it;
 *   the boundary guards pass it through unchanged.
 * - Bearer present but unverifiable: 401 (never a silent skip).
 * - Impersonation header on an applicable route: the EFFECTIVE identity of an
 *   active session of this actor, read-only (the strategy writes the audit).
 * - A decommissioned or missing tenant: 401 from assertTenantActive.
 */
export function resolveBoundaryPrincipal(
  db: BoundaryPrincipalDb,
  request: BoundaryPrincipalRequest,
): Promise<BoundaryPrincipal | null> {
  const memo = request as MemoRequest;
  if (!memo[PRINCIPAL_MEMO])
    memo[PRINCIPAL_MEMO] = loadBoundaryPrincipal(db, request);
  return memo[PRINCIPAL_MEMO] as Promise<BoundaryPrincipal | null>;
}

async function loadBoundaryPrincipal(
  db: BoundaryPrincipalDb,
  request: BoundaryPrincipalRequest,
): Promise<BoundaryPrincipal | null> {
  const attached = request.user?.sub ?? request.user?.userId;
  if (attached) {
    const tenantId = request.user?.tenant_id ?? null;
    const lifecycle =
      request.user?.tenant_lifecycle ??
      (await assertTenantActive(db, tenantId))?.lifecycle;
    return { userId: attached, tenantId, lifecycle };
  }

  const verified = await resolveAuthenticatedPrincipal(request);
  if (verified.status === 'absent') return null;
  if (verified.status === 'unverifiable') throw unverifiable();

  const asExpress = request as unknown as Request;
  const token = impersonationTokenFromRequest(asExpress);
  let userId = verified.userId;
  let tenantId: string | null;
  try {
    if (token && shouldApplyImpersonation(asExpress)) {
      const effective = await readActiveImpersonation(
        db,
        verified.userId,
        token,
      );
      userId = effective.userId;
      tenantId = effective.tenantId;
    } else {
      const profile = await db.profiles.findUnique({
        where: { id: verified.userId },
        select: { tenant_id: true },
      });
      tenantId = profile?.tenant_id ?? null;
    }
  } catch (error) {
    if (error instanceof UnauthorizedException) throw error;
    throw new UnauthorizedException(
      'Unable to verify account. Please try again later.',
    );
  }
  const lifecycle = (await assertTenantActive(db, tenantId))?.lifecycle;
  return { userId, tenantId, lifecycle };
}

const IMPERSONATION_TOKEN =
  /^impersonation_([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i;

/** Read-only effective identity of an active impersonation session of this actor. */
async function readActiveImpersonation(
  db: Pick<PrismaService, '$queryRaw'>,
  actorUserId: string,
  token: string,
): Promise<{ userId: string; tenantId: string }> {
  const sessionId = IMPERSONATION_TOKEN.exec(token)?.[1];
  if (!sessionId)
    throw new UnauthorizedException('Invalid impersonation token');
  const rows = await db.$queryRaw<
    Array<{ target_user_id: string; tenant_id: string }>
  >`
    SELECT il.target_user_id, il.tenant_id
    FROM impersonation_logs il
    WHERE il.id = ${sessionId}::uuid
      AND il.admin_id = ${actorUserId}::uuid
      AND il.ended_at IS NULL
      AND (il.expires_at IS NULL OR il.expires_at > NOW())
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) {
    throw new UnauthorizedException(
      'Impersonation session is inactive or its target is unavailable',
    );
  }
  return { userId: row.target_user_id, tenantId: row.tenant_id };
}
