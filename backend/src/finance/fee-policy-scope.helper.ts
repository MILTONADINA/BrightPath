import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

type FeePolicyReader = Pick<
  Prisma.TransactionClient,
  'academic_years' | 'grade_levels' | 'fee_structures'
>;

/** Reads: tenant-wide definitions plus the caller's own schools. */
export function feePolicyReadScopeWhere(
  scope?: ActorOrganizationScope,
): Prisma.fee_policy_versionsWhereInput {
  if (!scope || scope.tenantWide) return {};
  return {
    OR: [
      { organization_id: { in: scope.organizationIds } },
      { organization_id: null },
    ],
  };
}

/** Writes and publication: a school-scoped caller reaches only its own schools' policies. */
export function feePolicyWriteScopeWhere(
  scope?: ActorOrganizationScope,
): Prisma.fee_policy_versionsWhereInput {
  if (!scope || scope.tenantWide) return {};
  return { organization_id: { in: scope.organizationIds } };
}

/** Raw-SQL twin of feePolicyWriteScopeWhere, for row locks taken before the scoped read. */
export function feePolicyWriteScopeSql(
  scope?: ActorOrganizationScope,
): Prisma.Sql {
  if (!scope || scope.tenantWide) return Prisma.empty;
  return Prisma.sql`AND organization_id = ANY(${scope.organizationIds}::uuid[])`;
}

export async function assertAcademicYearInTenant(
  prisma: FeePolicyReader,
  tenantId: string,
  academicYearId: string,
): Promise<void> {
  const row = await prisma.academic_years.findFirst({
    where: { id: academicYearId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!row) throw new NotFoundException('Academic year not found');
}

/**
 * The cohort grade level must be in the tenant. A school-scoped actor may also
 * use only the policy's own school or a tenant-wide grade level; a tenant-wide
 * actor keeps the tenant-only rule.
 */
export async function assertCohortInScope(
  prisma: FeePolicyReader,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
  organizationId: string | null,
  gradeLevelId: string | null | undefined,
): Promise<void> {
  if (!gradeLevelId) return;
  const row = await prisma.grade_levels.findFirst({
    where: {
      id: gradeLevelId,
      tenant_id: tenantId,
      ...cohortGradeLevelScopeWhere(scope, organizationId),
    },
    select: { id: true },
  });
  if (!row) throw new NotFoundException('Grade level not found');
}

function cohortGradeLevelScopeWhere(
  scope: ActorOrganizationScope | undefined,
  organizationId: string | null,
): Prisma.grade_levelsWhereInput {
  if (!scope || scope.tenantWide) return {};
  return {
    OR: [
      { organization_id: organizationId ?? { in: scope.organizationIds } },
      { organization_id: null },
    ],
  };
}

/**
 * Which referenced structures a policy may use: live, active, in the policy's
 * academic year, and either tenant-wide or in the policy's own school.
 */
export function usableFeeStructuresWhere(
  tenantId: string,
  input: {
    academic_year_id: string;
    organization_id: string | null;
    fee_structure_ids: string[];
  },
): Prisma.fee_structuresWhereInput {
  return {
    id: { in: input.fee_structure_ids },
    tenant_id: tenantId,
    academic_year_id: input.academic_year_id,
    deleted_at: null,
    is_active: true,
    OR: [
      { organization_id: input.organization_id },
      { organization_id: null },
    ],
  };
}

/**
 * Every referenced fee must be usable (usableFeeStructuresWhere). Returns the
 * matched fees.
 */
export async function loadUsableFeeStructures(
  prisma: FeePolicyReader,
  tenantId: string,
  input: {
    academic_year_id: string;
    organization_id: string | null;
    fee_structure_ids: string[];
  },
) {
  if (input.fee_structure_ids.length === 0) return [];
  const distinct = new Set(input.fee_structure_ids).size;
  const fees = await prisma.fee_structures.findMany({
    where: usableFeeStructuresWhere(tenantId, input),
    select: { id: true, name: true, category: true, amount: true },
    take: distinct,
  });
  if (fees.length !== distinct) {
    throw new BadRequestException(
      'One or more fee structures are not available to this fee policy',
    );
  }
  return fees;
}
