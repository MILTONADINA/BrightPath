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
import { requireRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import type { SchoolCapabilityRequest } from '../auth/role-grants/school-capability.guard';
import { schoolsHolding } from '../auth/role-grants/school-capability-schools.helper';
import {
  EMPLOYMENT_WITHHELD_OPERATIONS,
  type EmploymentCapability,
  partitionReadCapability,
  partitionWriteCapability,
  STAFF_DATA_PARTITIONS,
  type StaffDataPartition,
} from '../common/capabilities/employment-relationships.capabilities';
import { activationBlocked } from '../common/capabilities/employment-relationships-applicability';
import { ErrorCode } from '../common/errors/error-codes';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import { requestGrantPrincipalId } from '../common/request-identity';
import { requireTenantId } from '../common/require-tenant-id';
import { PrismaService } from '../prisma/prisma.service';

export const EMPLOYMENT_OPERATION_KEY = 'employmentRelationshipsOperation';

/** Marker for a per-partition capability resolved from the `:partition` param. */
export const PARTITION_CAPABILITY = 'partition' as const;
export const PARTITION_WRITE_CAPABILITY = 'partition-write' as const;

export interface EmploymentOperationMeta {
  operation: string;
  capability:
    | EmploymentCapability
    | typeof PARTITION_CAPABILITY
    | typeof PARTITION_WRITE_CAPABILITY;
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
 * Runs FIRST. A handler with no operation marker, and an act withheld until it
 * can be done as specified, answer `404 RELEASE.OPERATION.DISABLED` to everyone.
 * FR-008 (BP-GLOBAL-AC-013): in a release-restricted runtime an operation also
 * stays on that 404 while its requirement rows carry a PENDING (or missing)
 * global acceptance cell. Elsewhere the stored grant below decides.
 */
@Injectable()
export class EmploymentAdmissionGuard implements CanActivate {
  /** FR-008 applicability gate; replaceable only in tests. */
  blocked: (operationId: string) => boolean = activationBlocked;
  /** Release-restriction marker; replaceable only in tests. */
  restricted: () => boolean = () => isReleaseRestrictedRuntime(process.env);

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const meta = metaFor(this.reflector, context);
    if (
      meta &&
      !EMPLOYMENT_WITHHELD_OPERATIONS.has(meta.operation) &&
      !(this.restricted() && this.blocked(meta.operation))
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

/** True only when this session's one snapshot proved a second factor. */
function secondFactorProven(request: SchoolCapabilityRequest): boolean {
  try {
    const snapshot = requireRequestSnapshot(request);
    return (
      snapshot.subjectId === request.user?.sub &&
      snapshot.mfa.sessionProven === true
    );
  } catch {
    return false;
  }
}

/**
 * Runs LAST. Admits only a live stored school grant of the declared capability
 * (feature 30 FR-072) and narrows the request to the schools where it is held;
 * a role label admits nobody and impersonation is refused. The step-up refusal
 * is raised here, before any pipe, replay reservation or write. Denials are
 * logged with the operation name only (no ids, no payload).
 */
@Injectable()
export class EmploymentCapabilityGuard implements CanActivate {
  private readonly logger = new Logger(EmploymentCapabilityGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const meta = metaFor(this.reflector, context);
    const request = context
      .switchToHttp()
      .getRequest<SchoolCapabilityRequest>();
    const actorId = requestGrantPrincipalId(request);
    const tenantId = requireTenantId(request.user?.tenant_id);
    const capability = meta ? this.resolveCapability(meta, request) : null;
    const schools = capability
      ? await this.schools(tenantId, actorId, capability, request)
      : [];
    if (schools.length === 0) {
      this.logger.warn(
        `employment capability denied: ${meta?.operation ?? 'unmarked'}`,
      );
      throw new ForbiddenException({
        code: ErrorCode.AUTH_ROLE_INSUFFICIENT,
        message: 'You do not have access to this information.',
      });
    }
    request.tenantId = tenantId;
    request.organizationScope = {
      tenantWide: false,
      organizationIds: schools,
    };
    return true;
  }

  private async schools(
    tenantId: string,
    actorId: string,
    capability: EmploymentCapability,
    request: SchoolCapabilityRequest,
  ): Promise<string[]> {
    // A missing second factor answers SECURITY.STEP_UP.REQUIRED (INV-AUTHZ-610),
    // which the portal transport confirms and sends once more.
    return schoolsHolding(
      tenantId,
      actorId,
      capability,
      new Date(),
      this.prisma,
      secondFactorProven(request),
    );
  }

  private resolveCapability(
    meta: EmploymentOperationMeta,
    request: SchoolCapabilityRequest,
  ): EmploymentCapability | null {
    if (
      meta.capability !== PARTITION_CAPABILITY &&
      meta.capability !== PARTITION_WRITE_CAPABILITY
    )
      return meta.capability;
    const partition = request.params?.partition;
    if (!STAFF_DATA_PARTITIONS.includes(partition as StaffDataPartition)) {
      return null;
    }
    return meta.capability === PARTITION_WRITE_CAPABILITY
      ? partitionWriteCapability(partition as StaffDataPartition)
      : partitionReadCapability(partition as StaffDataPartition);
  }
}
