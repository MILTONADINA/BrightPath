import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Optional,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { IS_PUBLIC_KEY } from '../auth/public.decorator';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../common/decorators/release-authority-probe.decorator';
import { isMappableOperation } from '../platform/entitlement-operation-map-choices.helper';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import { writeLifecycleAudit } from './tenancy-lifecycle-intent.helper';
import {
  PLAN_EXCLUDES_MESSAGE,
  planExcludesOperation,
} from './plan-operation-map.helper';
import {
  auditBoundaryDecision,
  type BoundaryPrincipalRequest,
  evaluateLifecycleBoundary,
  isRetainedPath,
  loadLifecycleBoundaryState,
  type LifecycleRetainedPath,
  resolveBoundaryPrincipal,
  retainedUseAuthorized,
} from './lifecycle-boundary.helper';
import {
  DenyAllRetainedPathGrants,
  NoRetainedPathPolicy,
  RETAINED_PATH_GRANTS,
  RETAINED_PATH_POLICY,
  type RetainedPathGrantPort,
  type RetainedPathPolicyPort,
} from './revocation-effect.helper';

export const LIFECYCLE_BOUNDARY_KEY = 'tenancy-lifecycle:boundary';

/** Audit label for an authenticated route that carries no catalogue operation id. */
export const UNCLASSIFIED_OPERATION_ID = 'UNCLASSIFIED_ROUTE';

export interface LifecycleBoundaryMetadata {
  /** Catalogue operation id the entitlement-operation map refers to. */
  operationId: string;
  /** Present only for a retained path class from the closed allowlist. */
  retained?: LifecycleRetainedPath;
}

/**
 * Mark a tenant-dependent route with its catalogue operation id and, for a
 * retained path, its class. An unknown retained class fails at boot, so a
 * typo can never silently widen the allowlist.
 */
export function LifecycleBoundary(
  operationId: string,
  retained?: LifecycleRetainedPath,
): MethodDecorator & ClassDecorator {
  if (!/^[A-Z][A-Z0-9_]{1,127}$/.test(operationId)) {
    throw new Error(`Invalid lifecycle operation id: ${operationId}`);
  }
  if (retained !== undefined && !isRetainedPath(retained)) {
    throw new Error(
      `Unknown retained lifecycle path class: ${String(retained)}`,
    );
  }
  const meta: LifecycleBoundaryMetadata = { operationId, retained };
  return SetMetadata(LIFECYCLE_BOUNDARY_KEY, meta);
}

const BOUNDARY_MESSAGES = {
  restriction:
    'Your school is restricted. You can still export your data and contact support',
  cancellation:
    'Service for your school has been cancelled. You can still export your data and contact support',
  suspension: 'This operation is suspended for your subscription',
} as const;

/**
 * Feature 36 FR-023 / FR-010, registered as a global APP_GUARD after the
 * authentication-resolving guards (app.module.ts). Boundary facts are re-read
 * on every request (no cache) from the server-derived tenant of the verified
 * principal, never from a path or body id.
 *
 * - @Public(), release-authority probes and requests with no bearer pass
 *   through unchanged (the controller guard still refuses unauthenticated).
 * - A tenantless principal (platform operator) passes: it has no tenant
 *   boundary and is governed by its own catalogued boundary.
 * - Under a tenant-wide boundary (tenant flag restricted/suspended, in-force
 *   restriction, effective cancellation) every route is dependent unless it is
 *   marked with a retained class; an unmarked route is denied (deny by default).
 * - An entitlement suspension stops only its mapped catalogue operations.
 * - feature 36 J135: a published operation map stops a mappable operation for a
 *   school whose plan holds none of its features. The operation id comes from
 *   the compiled release catalogue binding of the request.
 * - A retained class is admitted only when RETAINED_PATH_POLICY and the
 *   separate RETAINED_PATH_GRANTS both authorize it; both default to deny.
 *   Every retained use and every denial is audited without payload.
 *
 * This guard never replaces an authorization guard (least privilege).
 */
@Injectable()
export class LifecycleBoundaryGuard implements CanActivate {
  private readonly policy: RetainedPathPolicyPort;
  private readonly grants: RetainedPathGrantPort;

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    @Optional() @Inject(RETAINED_PATH_POLICY) policy?: RetainedPathPolicyPort,
    @Optional() @Inject(RETAINED_PATH_GRANTS) grants?: RetainedPathGrantPort,
    @Optional() private readonly catalogue?: ReleaseCatalogueGateService,
  ) {
    this.policy = policy ?? new NoRetainedPathPolicy();
    this.grants = grants ?? new DenyAllRetainedPathGrants();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (typeof context.getType === 'function' && context.getType() !== 'http')
      return true;
    const targets = [context.getHandler(), context.getClass()];
    if (
      this.reflector.getAllAndOverride<unknown>(IS_PUBLIC_KEY, targets) === true
    )
      return true;
    if (
      this.reflector.getAllAndOverride<unknown>(
        RELEASE_AUTHORITY_PROBE_KEY,
        targets,
      ) === true
    ) {
      return true;
    }
    const meta = this.reflector.getAllAndOverride<
      LifecycleBoundaryMetadata | undefined
    >(LIFECYCLE_BOUNDARY_KEY, targets);

    const request = context
      .switchToHttp()
      .getRequest<BoundaryPrincipalRequest>();
    const principal = await resolveBoundaryPrincipal(this.prisma, request);
    if (!principal) return true;
    const tenantId = principal.tenantId;
    if (!tenantId) {
      // A marked dependent operation with no resolvable tenant cannot be
      // evaluated: fail closed. Unmarked tenantless routes are platform routes.
      if (meta)
        throw new DomainException(
          ErrorCode.TENANT_NOT_FOUND,
          'Tenant not found',
        );
      return true;
    }

    const now = new Date();
    const state = await loadLifecycleBoundaryState(this.prisma, tenantId);
    state.tenantLifecycle = principal.lifecycle;
    const catalogued = this.catalogue?.operationIdOf(context) ?? undefined;
    const mappable =
      catalogued && isMappableOperation(catalogued) ? catalogued : undefined;
    const marked = meta?.operationId ?? mappable;
    const operationId = marked ?? UNCLASSIFIED_OPERATION_ID;
    const verdict = evaluateLifecycleBoundary(
      state,
      { operationId: marked, retained: meta?.retained },
      now,
      tenantId,
    );
    if (verdict.verdict === 'allow') {
      if (mappable && !meta?.retained) {
        await this.assertPlanIncludes(
          tenantId,
          principal.userId,
          mappable,
          now,
        );
      }
      return true;
    }

    if (verdict.verdict === 'allow_retained' && meta?.retained) {
      const admitted = await retainedUseAuthorized(
        { policy: this.policy, grants: this.grants },
        { tenantId, actorUserId: principal.userId, retained: meta.retained },
        now,
      );
      if (admitted) {
        await auditBoundaryDecision(
          this.prisma,
          tenantId,
          principal.userId,
          operationId,
          verdict,
        );
        return true;
      }
    }

    const code =
      verdict.verdict === 'deny'
        ? verdict.code
        : codeFor(verdict.boundary, principal.lifecycle);
    await auditBoundaryDecision(
      this.prisma,
      tenantId,
      principal.userId,
      operationId,
      {
        verdict: 'deny',
        boundary: verdict.boundary,
        boundaryId: verdict.boundaryId,
        code,
      },
    );
    throw new DomainException(code, BOUNDARY_MESSAGES[verdict.boundary], {
      boundary: verdict.boundary,
    });
  }

  private async assertPlanIncludes(
    tenantId: string,
    actorUserId: string,
    operationId: string,
    now: Date,
  ): Promise<void> {
    if (
      !(await planExcludesOperation(this.prisma, tenantId, operationId, now))
    ) {
      return;
    }
    await writeLifecycleAudit(this.prisma, {
      tenantId,
      actorUserId,
      action: 'LIFECYCLE_BOUNDARY_DENIED',
      resourceType: 'plan',
      resourceId: tenantId,
      changes: { operation_id: operationId },
    });
    throw new DomainException(
      ErrorCode.ENTITLEMENT_OPERATION_SUSPENDED,
      PLAN_EXCLUDES_MESSAGE,
      { boundary: 'plan' },
    );
  }
}

function codeFor(
  boundary: 'restriction' | 'suspension' | 'cancellation',
  lifecycle: string | undefined,
): ErrorCode {
  if (boundary === 'restriction') return ErrorCode.TENANT_RESTRICTED;
  if (boundary === 'cancellation') return ErrorCode.TENANT_SERVICE_CANCELLED;
  return lifecycle === 'suspended'
    ? ErrorCode.TENANT_SUSPENDED
    : ErrorCode.ENTITLEMENT_OPERATION_SUSPENDED;
}
