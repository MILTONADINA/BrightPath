import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
  scopeCoversOrganization,
} from '../common/organization-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { staffTenantRelationWhere } from './staff-organization-scope.helper';

/**
 * feature-17 shared server helpers. Every read predicates tenant_id AND the
 * leaf organization_id (service_role bypasses RLS). An unknown and an
 * out-of-scope id answer the same uniform not-found (FR-001).
 */

export type EmploymentTx = Prisma.TransactionClient;

export function employmentNotFound(): DomainException {
  return new DomainException(
    ErrorCode.EMPLOYMENT_NOT_FOUND,
    'Employment record not found',
  );
}

export function toIsoDateValue(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

export function isoDateString(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

/** Load a staff directory row inside the exact tenant and leaf, or not-found. */
export async function loadLeafStaff(
  tx: EmploymentTx,
  tenantId: string,
  scope: ActorOrganizationScope,
  staffId: string,
  organizationId: string,
) {
  if (!scopeCoversOrganization(scope, organizationId)) {
    throw employmentNotFound();
  }
  const staff = await tx.staff.findFirst({
    where: {
      id: staffId,
      tenant_id: tenantId,
      organization_id: organizationId,
      deleted_at: null,
      ...staffTenantRelationWhere(tenantId),
    },
    select: { id: true, organization_id: true },
  });
  if (!staff) throw employmentNotFound();
  return staff;
}

/** Load an employment inside the caller's tenant and school scope. */
export async function loadScopedEmployment(
  tx: EmploymentTx,
  tenantId: string,
  scope: ActorOrganizationScope,
  employmentId: string,
) {
  const employment = await tx.hr_employments.findFirst({
    where: {
      id: employmentId,
      tenant_id: tenantId,
      ...requiredOrganizationRecordScopeWhere(scope),
    },
  });
  if (!employment) throw employmentNotFound();
  return employment;
}

/** Same intent replays the stored row; a different request under it is refused. */
export function replayOrRefuse<T>(existing: T, sameRequest: boolean): T {
  if (!sameRequest) {
    throw new ConflictException({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      message: 'This intent id was already used for a different request',
    });
  }
  return existing;
}

/** Atomic, value-free audit fact (opaque identifiers only, FR-004). */
export async function writeEmploymentAudit(
  tx: EmploymentTx,
  input: {
    tenantId: string;
    organizationId: string;
    actorId: string;
    action: string;
    resourceType: string;
    resourceId: string;
    changes?: Prisma.InputJsonValue;
  },
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: input.tenantId,
      user_id: input.actorId,
      action: input.action,
      resource_type: input.resourceType,
      resource_id: input.resourceId,
      school_id: input.organizationId,
      changes: input.changes ?? {},
      status: 'success',
    },
  });
}

/** Map a unique-key race (P2002) or a serialization failure (P2034) to the declared 409. */
export function mapEmploymentWriteError(error: unknown): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === 'P2002' || error.code === 'P2034')
  ) {
    throw new DomainException(
      ErrorCode.EMPLOYMENT_VERSION_CONFLICT,
      'The record changed while you were editing; reload and try again',
    );
  }
  throw error;
}

export const SERIALIZABLE = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
} as const;
