import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { APP_ROLES } from '../auth/app-roles';

/**
 * F1001 — POST /owner/schools/:id/assign-principal used to accept ANY same-tenant
 * staff row:
 *
 *   const staff = await prisma.staff.findFirst({
 *     where: { user_id: userId, tenant_id: tenantId, deleted_at: null },
 *   });
 *   if (!staff) throw new NotFoundException('Staff member not found');
 *   await prisma.schools.update({ ... data: { principal_id: staff.profile_id } });
 *   return { success: true, staffId: staff.id };
 *
 * That checks neither employment status, nor the school's organization, nor any
 * principal eligibility, and it mutates no role. An active teacher, a terminated
 * staff member, or staff belonging to a DIFFERENT organization inside the same
 * tenant could all be recorded as a school's principal while remaining forbidden
 * from every principal workflow — an inert principal. It also wrote a bare
 * `profile_id`, which is nullable: a staff row without one silently BLANKED
 * `schools.principal_id` and still reported success.
 *
 * The eligibility rule is the one the adjacent picker already applies
 * (`getAvailablePrincipals`: same organization + a principal designation), plus
 * the repo-canonical active-employment allowlist used by the sibling leadership
 * assignment (principal-hod-assignment.helper). Role and assignment are
 * established together inside ONE transaction so the two cannot disagree.
 */

/** Canonical active-employment allowlist (principal-hod-assignment.helper). */
export const PRINCIPAL_ACTIVE_EMPLOYMENT = [
  'active',
  'probation',
  'on_leave',
] as const;

/** Full-principal roles; a deputy is deliberately NOT one of these. */
const PRINCIPAL_ROLES: string[] = [
  APP_ROLES.PRINCIPAL,
  APP_ROLES.TVET_PRINCIPAL,
];

interface EligibleStaff {
  id: string;
  user_id: string;
  profile_id: string | null;
  organization_id: string;
  designation: string;
  employment_status: string;
}

async function loadEligibleStaff(
  tx: Prisma.TransactionClient,
  userId: string,
  tenantId: string,
  organizationId: string,
): Promise<EligibleStaff> {
  const staff = await tx.staff.findFirst({
    where: { user_id: userId, tenant_id: tenantId, deleted_at: null },
    select: {
      id: true,
      user_id: true,
      profile_id: true,
      organization_id: true,
      designation: true,
      employment_status: true,
    },
  });
  if (!staff) throw new NotFoundException('Staff member not found');

  if (
    !PRINCIPAL_ACTIVE_EMPLOYMENT.includes(
      staff.employment_status.toLowerCase() as (typeof PRINCIPAL_ACTIVE_EMPLOYMENT)[number],
    )
  ) {
    throw new BadRequestException(
      'Staff member is not in active employment and cannot be assigned as principal',
    );
  }
  if (staff.organization_id !== organizationId) {
    throw new BadRequestException(
      'Staff member does not belong to this school organization',
    );
  }
  return staff;
}

/**
 * Grant the principal role in the same transaction as the assignment, unless the
 * target already holds a full-principal role in this tenant. Mirrors
 * `ensureHodRole` in principal-hod-assignment.helper.
 */
async function ensurePrincipalRole(
  tx: Prisma.TransactionClient,
  tenantId: string,
  userId: string,
  organizationId: string,
  existingRoleId: string | null,
): Promise<void> {
  if (existingRoleId) return;
  await tx.user_roles.create({
    data: {
      tenant_id: tenantId,
      user_id: userId,
      organization_id: organizationId,
      role: APP_ROLES.PRINCIPAL,
    },
  });
}

export function assignSchoolPrincipal(
  prisma: PrismaService,
  schoolId: string,
  userId: string,
  tenantId: string,
): Promise<{ success: boolean; staffId: string }> {
  return prisma.$transaction(async (tx) => {
    const school = await tx.schools.findFirst({
      where: { id: schoolId, tenant_id: tenantId },
      select: { id: true, organization_id: true },
    });
    if (!school) throw new NotFoundException('School not found');
    if (!school.organization_id) {
      throw new BadRequestException('School has no organization defined');
    }

    const staff = await loadEligibleStaff(
      tx,
      userId,
      tenantId,
      school.organization_id,
    );

    const existingRole = await tx.user_roles.findFirst({
      where: {
        tenant_id: tenantId,
        user_id: staff.user_id,
        role: { in: PRINCIPAL_ROLES },
        OR: [
          { organization_id: school.organization_id },
          { organization_id: null },
        ],
      },
      select: { id: true },
    });
    // Eligible either because HR designates them a principal (the same rule the
    // owner's picker renders) or because they already hold the role.
    if (!existingRole && !/principal/i.test(staff.designation)) {
      throw new BadRequestException(
        'Staff member is not designated as a principal',
      );
    }

    // schools.principal_id REFERENCES profiles(id). profiles.id IS the auth user
    // id, so COALESCE(profile_id, user_id) — the same resolution the canonical
    // principal-transfer path uses — never writes NULL over a real principal.
    const principalProfileId = staff.profile_id ?? staff.user_id;
    const profile = await tx.profiles.findFirst({
      where: { id: principalProfileId, tenant_id: tenantId, archived_at: null },
      select: { id: true },
    });
    if (!profile) {
      throw new BadRequestException(
        'Staff member has no active profile to assign as principal',
      );
    }

    await ensurePrincipalRole(
      tx,
      tenantId,
      staff.user_id,
      school.organization_id,
      existingRole?.id ?? null,
    );

    const assigned = await tx.schools.updateMany({
      where: { id: schoolId, tenant_id: tenantId },
      data: { principal_id: principalProfileId, updated_at: new Date() },
    });
    // Tenant-scoped: a school that moved out from under this owner mid-request
    // must not report a successful no-op assignment.
    if (assigned.count !== 1) throw new NotFoundException('School not found');

    return { success: true, staffId: staff.id };
  });
}
