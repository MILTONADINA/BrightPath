import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  ActorOrganizationScope,
  assertScopeCoversResolvedOrganization,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';
import { examPersonScopeWhere } from './exams-scope.helper';

/**
 * SEC-009 / INV-TENANCY-034: school scope of the term-scoped exam slots.
 *
 * `exam_timetable_slots` reaches no school through a relation (term and
 * course are tenant-wide), so it carries its own nullable `organization_id`
 * (migration 20261204121500). A slot left unfiled by the backfill is visible
 * only to a tenant-wide caller: the `in` predicate never matches NULL.
 */
export const EXAM_SLOT_NOT_FOUND = 'Exam slot not found for this tenant';
const SCHOOL_NOT_FOUND = 'School not found';

/** Slots of the caller's schools; `{}` for a tenant-wide caller. */
export function examSlotScopeWhere(
  scope: ActorOrganizationScope,
): Prisma.exam_timetable_slotsWhereInput {
  return requiredOrganizationRecordScopeWhere(scope);
}

/** Load a live slot of the caller's tenant AND schools, or 404. */
export async function requireScopedExamSlot(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  const slot = await prisma.exam_timetable_slots.findFirst({
    where: {
      id,
      tenant_id: tenantId,
      deleted_at: null,
      ...examSlotScopeWhere(scope),
    },
    select: {
      id: true,
      start_time: true,
      end_time: true,
      organization_id: true,
    },
  });
  if (!slot) throw new NotFoundException(EXAM_SLOT_NOT_FOUND);
  return slot;
}

/**
 * The invigilator must be staff of the slot's own school — even for a
 * tenant-wide caller — or, for an unfiled slot, of the caller's schools.
 */
export async function requireSlotInvigilator(
  prisma: PrismaService,
  staffId: string,
  tenantId: string,
  slotOrganizationId: string | null,
  scope: ActorOrganizationScope,
) {
  const staffScope: ActorOrganizationScope = slotOrganizationId
    ? { tenantWide: false, organizationIds: [slotOrganizationId] }
    : scope;
  const invigilator = await prisma.staff.findFirst({
    where: {
      id: staffId,
      tenant_id: tenantId,
      deleted_at: null,
      ...examPersonScopeWhere(staffScope),
    },
    select: { id: true },
  });
  if (!invigilator) throw new NotFoundException('Invigilator not found');
}

/**
 * The school a new slot is filed under, derived server-side:
 *  - a school the request names (validated upstream by RolesGuard and again
 *    here), else
 *  - the caller's only school, else
 *  - for a tenant-wide caller, the tenant's only non-group school.
 * Several candidates without a named one are refused, never guessed.
 */
export async function resolveSlotOrganizationId(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  namedOrganizationIds: readonly string[],
): Promise<string> {
  const named = [...new Set(namedOrganizationIds)];
  if (named.length > 1) {
    throw new ForbiddenException('Name exactly one school for this exam slot');
  }
  const candidate =
    named[0] ?? (await defaultSlotOrganization(prisma, tenantId, scope));
  // ADR-006 / INV-TENANCY-009: even a named group covered by a tenant-wide
  // grant is not an operational school. Refuse it exactly like an unknown id.
  const organization = await prisma.organizations.findFirst({
    where: { id: candidate, tenant_id: tenantId, type: { not: 'group' } },
    select: { id: true },
  });
  assertScopeCoversResolvedOrganization(
    scope,
    organization?.id,
    SCHOOL_NOT_FOUND,
  );
  return organization.id;
}

async function defaultSlotOrganization(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
): Promise<string> {
  const ambiguous = (holder: string) =>
    new ForbiddenException(
      `${holder} several schools; name the school this exam slot belongs to`,
    );
  if (!scope.tenantWide) {
    if (scope.organizationIds.length !== 1) throw ambiguous('You hold');
    return scope.organizationIds[0];
  }
  const schools = await prisma.organizations.findMany({
    where: { tenant_id: tenantId, type: { not: 'group' } },
    select: { id: true },
    take: 2,
  });
  if (schools.length === 0) throw new NotFoundException(SCHOOL_NOT_FOUND);
  if (schools.length > 1) throw ambiguous('This tenant holds');
  return schools[0].id;
}
