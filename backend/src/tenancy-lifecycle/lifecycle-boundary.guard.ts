import {
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  auditBoundaryDecision,
  evaluateLifecycleBoundary,
  isRetainedPath,
  loadLifecycleBoundaryState,
  type LifecycleRetainedPath,
} from './lifecycle-boundary.helper';

export const LIFECYCLE_BOUNDARY_KEY = 'tenancy-lifecycle:boundary';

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
    throw new Error(`Unknown retained lifecycle path class: ${String(retained)}`);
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

interface BoundaryRequest {
  user?: { sub?: string; tenant_id?: string | null };
}

/**
 * Feature 36 FR-023 / FR-010: at a restriction, effective cancellation or
 * suspension boundary, new dependent effects stop while the closed retained
 * paths stay available and audited. Boundary facts are re-read on every
 * request (no cache), from the server-derived tenant of the verified
 * principal, never from a path or body id. Routes without the decorator are
 * not dependent operations and pass through unchanged; this guard does not
 * replace TenantActiveGuard or any authorization guard (least privilege).
 */
@Injectable()
export class LifecycleBoundaryGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const meta = this.reflector.getAllAndOverride<LifecycleBoundaryMetadata | undefined>(
      LIFECYCLE_BOUNDARY_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!meta) return true;

    const request = context.switchToHttp().getRequest<BoundaryRequest>();
    const tenantId = request.user?.tenant_id;
    if (!tenantId) {
      // A dependent operation with no resolvable tenant cannot be evaluated: fail closed.
      throw new DomainException(ErrorCode.TENANT_NOT_FOUND, 'Tenant not found');
    }
    const actor = request.user?.sub ?? null;
    const state = await loadLifecycleBoundaryState(this.prisma, tenantId);
    const verdict = evaluateLifecycleBoundary(state, meta, new Date());
    if (verdict.verdict === 'allow') return true;

    await auditBoundaryDecision(this.prisma, tenantId, actor, meta.operationId, verdict);
    if (verdict.verdict === 'allow_retained') return true;
    throw new DomainException(
      verdict.code,
      BOUNDARY_MESSAGES[verdict.boundary],
      { boundary: verdict.boundary },
    );
  }
}
