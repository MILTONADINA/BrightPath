import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  EMPLOYMENT_ADMITTED_OPERATIONS,
  type EmploymentCapability,
  employmentCapabilityGranted,
  partitionReadCapability,
  STAFF_DATA_PARTITIONS,
  type StaffDataPartition,
} from '../common/capabilities/employment-relationships.capabilities';
import { activationBlocked } from '../common/capabilities/employment-relationships-applicability';
import { ErrorCode } from '../common/errors/error-codes';
import { releaseTermAdmits } from '../release-authority/runtime-operation-admission.helper';

export const EMPLOYMENT_OPERATION_KEY = 'employmentRelationshipsOperation';

/** Marker for a per-partition capability resolved from the `:partition` param. */
export const PARTITION_CAPABILITY = 'partition' as const;

export interface EmploymentOperationMeta {
  operation: string;
  capability: EmploymentCapability | typeof PARTITION_CAPABILITY;
}

export const EmploymentOperation = (
  operation: string,
  capability: EmploymentOperationMeta['capability'],
) =>
  SetMetadata(EMPLOYMENT_OPERATION_KEY, {
    operation,
    capability,
  } satisfies EmploymentOperationMeta);

function metaFor(
  reflector: Reflector,
  context: ExecutionContext,
): EmploymentOperationMeta | undefined {
  return reflector.get<EmploymentOperationMeta | undefined>(
    EMPLOYMENT_OPERATION_KEY,
    context.getHandler(),
  );
}

/**
 * Runs FIRST. An operation the release profile does not admit answers the
 * registered `404 RELEASE.OPERATION.DISABLED` (O-53-4) before any auth, pipe
 * or domain read, so no success path is reachable (FR-005). A handler with no
 * operation marker is treated as unadmitted (fail closed).
 *
 * FR-008 (BP-GLOBAL-AC-013): even an operation a profile admits stays on the
 * same 404 while its requirement rows carry any PENDING (or missing) global
 * acceptance cell, or while the operation has no requirement mapping.
 */
@Injectable()
export class EmploymentAdmissionGuard implements CanActivate {
  /**
   * Development/test legacy term only (INV-AUTHZ-190): a release-restricted
   * runtime decides from the ADR-007 decision on the request instead.
   */
  admitted: ReadonlySet<string> = EMPLOYMENT_ADMITTED_OPERATIONS;
  /** FR-008 applicability gate; replaceable only in tests. */
  blocked: (operationId: string) => boolean = activationBlocked;

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const meta = metaFor(this.reflector, context);
    // INV-AUTHZ-190: the single runtime admission term; the FR-008 cell
    // term (`blocked`) stays deny-only in every runtime.
    if (
      meta &&
      releaseTermAdmits(context, () => this.admitted.has(meta.operation)) &&
      !this.blocked(meta.operation)
    ) {
      return true;
    }
    throw new NotFoundException({
      statusCode: 404,
      error: 'Not Found',
      code: 'RELEASE.OPERATION.DISABLED',
      message: 'This operation is not available in this release.',
    });
  }
}

/**
 * Runs LAST (after RolesGuard resolved the caller's roles and school scope).
 * Capabilities are deny-by-default; a role label alone never satisfies one.
 * Denials are logged with the operation name only (no ids, no payload).
 */
@Injectable()
export class EmploymentCapabilityGuard implements CanActivate {
  private readonly logger = new Logger(EmploymentCapabilityGuard.name);

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const meta = metaFor(this.reflector, context);
    const request = context.switchToHttp().getRequest<RoleScopedRequest>();
    const capability = meta ? this.resolveCapability(meta, request) : null;
    const roles = (request.authorizedRoles ?? []) as string[];
    if (capability && employmentCapabilityGranted(capability, roles)) {
      return true;
    }
    this.logger.warn(
      `employment capability denied: ${meta?.operation ?? 'unmarked'}`,
    );
    throw new ForbiddenException({
      code: ErrorCode.AUTH_ROLE_INSUFFICIENT,
      message: 'You do not have access to this information.',
    });
  }

  private resolveCapability(
    meta: EmploymentOperationMeta,
    request: RoleScopedRequest,
  ): EmploymentCapability | null {
    if (meta.capability !== PARTITION_CAPABILITY) return meta.capability;
    const params = (request as { params?: Record<string, string> }).params;
    const partition = params?.partition;
    if (!STAFF_DATA_PARTITIONS.includes(partition as StaffDataPartition)) {
      return null;
    }
    return partitionReadCapability(partition as StaffDataPartition);
  }
}
