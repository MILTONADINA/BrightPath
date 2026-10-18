import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/** Fail-closed scope used only when a protected controller was invoked without RolesGuard. */
export const NO_BOARDING_ORGANIZATION_SCOPE: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [],
};

/** Compatibility scope for non-HTTP service callers; production controllers always pass one. */
export const TENANT_WIDE_BOARDING_SCOPE: ActorOrganizationScope = {
  tenantWide: true,
  organizationIds: [],
};

export function boardingRecordOrganizationWhere(
  scope: ActorOrganizationScope,
): { organization_id?: Prisma.StringFilter } {
  return scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
}

export function boardingStudentWhere(
  tenantId: string,
  scope: ActorOrganizationScope,
  liveOnly = true,
): Prisma.studentsWhereInput {
  return {
    tenant_id: tenantId,
    ...(scope.tenantWide
      ? {}
      : { organization_id: { in: scope.organizationIds } }),
    ...(liveOnly ? { deleted_at: null } : {}),
  };
}

export function boardingDormitoryWhere(
  tenantId: string,
  scope: ActorOrganizationScope,
): Prisma.dormitoriesWhereInput {
  return {
    tenant_id: tenantId,
    ...(scope.tenantWide
      ? {}
      : { organization_id: { in: scope.organizationIds } }),
  };
}

export function boardingBedAllocationWhere(
  tenantId: string,
  scope: ActorOrganizationScope,
): Prisma.bed_allocationsWhereInput {
  if (scope.tenantWide) return { tenant_id: tenantId };
  return {
    tenant_id: tenantId,
    students: boardingStudentWhere(tenantId, scope),
    dormitories: boardingDormitoryWhere(tenantId, scope),
    dormitory_rooms: {
      tenant_id: tenantId,
      dormitories: boardingDormitoryWhere(tenantId, scope),
    },
  };
}

export function boardingHostelAllocationWhere(
  tenantId: string,
  scope: ActorOrganizationScope,
): Prisma.hostel_allocationsWhereInput {
  return {
    tenant_id: tenantId,
    hostel_rooms: {
      university_hostels: {
        tenant_id: tenantId,
        ...(scope.tenantWide
          ? {}
          : { organization_id: { in: scope.organizationIds } }),
      },
    },
    student_program_enrollments: {
      tenant_id: tenantId,
      students: {
        tenant_id: tenantId,
        ...(scope.tenantWide
          ? {}
          : { organization_id: { in: scope.organizationIds } }),
      },
    },
  };
}

export function boardingMessBillWhere(
  tenantId: string,
  scope: ActorOrganizationScope,
): Prisma.mess_billsWhereInput {
  return {
    tenant_id: tenantId,
    hostel_allocations: boardingHostelAllocationWhere(tenantId, scope),
  };
}

/** Parameterized SQL predicate for a trusted organization-id column expression. */
export function boardingOrganizationScopeSql(
  organizationIdColumn: Prisma.Sql,
  scope: ActorOrganizationScope,
): Prisma.Sql {
  if (scope.tenantWide) return Prisma.empty;
  if (scope.organizationIds.length === 0) return Prisma.sql`AND FALSE`;
  return Prisma.sql`AND ${organizationIdColumn} IN (${Prisma.join(
    scope.organizationIds.map((id) => Prisma.sql`${id}::uuid`),
  )})`;
}

/** Scope nullable organization-owned rows; NULL is deliberate tenant-wide content. */
export function boardingNullableOrganizationScopeSql(
  organizationIdColumn: Prisma.Sql,
  scope: ActorOrganizationScope,
): Prisma.Sql {
  if (scope.tenantWide) return Prisma.empty;
  if (scope.organizationIds.length === 0) return Prisma.sql`AND FALSE`;
  return Prisma.sql`AND (
    ${organizationIdColumn} IS NULL
    OR ${organizationIdColumn} IN (${Prisma.join(
      scope.organizationIds.map((id) => Prisma.sql`${id}::uuid`),
    )})
  )`;
}

/** Resolve an organization for a write whose DTO has no organization selector. */
export function boardingWriteOrganizationId(
  scope: ActorOrganizationScope,
): string | null {
  if (scope.tenantWide) return null;
  if (scope.organizationIds.length === 1) return scope.organizationIds[0];
  throw new ForbiddenException(
    'A single school scope is required for this boarding write',
  );
}

export function assertSameBoardingOrganization(
  left: string,
  right: string,
): void {
  if (left !== right) {
    throw new ForbiddenException(
      'The boarding student and residence must belong to the same school',
    );
  }
}
