import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { scopeCoversOrganization } from '../common/organization-scope.helper';

type SubjectOrganizationReader = Pick<
  PrismaService,
  'profiles' | 'user_roles' | 'students' | 'staff'
>;

export interface GdprActorContext {
  actorUserId: string;
  organizationScope?: ActorOrganizationScope;
}

/**
 * Bind an arbitrary GDPR subject to the exact schools authorized by the
 * caller's route-authorizing role rows. A tenant-wide target role or an
 * identity with no resolvable school is deliberately unavailable to a
 * school-scoped caller.
 */
export async function assertGdprSubjectOrganizationAuthority(
  prisma: SubjectOrganizationReader,
  subjectUserId: string,
  tenantId: string,
  actor: GdprActorContext,
): Promise<void> {
  if (!tenantId || !actor.actorUserId || !actor.organizationScope) {
    throw new ForbiddenException('GDPR subject organization scope is required');
  }
  if (actor.actorUserId === subjectUserId) return;

  const [profile, roleRows, studentRows, staffRows] = await Promise.all([
    prisma.profiles.findFirst({
      where: { id: subjectUserId, tenant_id: tenantId },
      select: { id: true, organization_id: true },
    }),
    prisma.user_roles.findMany({
      // prisma-scan-allow-unbounded: an authorization decision needs the
      // subject's complete distinct organization provenance; a cap could omit
      // a school and permit an irreversible cross-school erasure.
      where: { user_id: subjectUserId, tenant_id: tenantId },
      select: { organization_id: true },
      distinct: ['organization_id'],
    }),
    prisma.students.findMany({
      // prisma-scan-allow-unbounded: all identity-linked student schools must
      // be covered or an export/erasure would disclose or alter the omitted one.
      where: {
        profile_id: subjectUserId,
        tenant_id: tenantId,
        deleted_at: null,
      },
      select: { organization_id: true },
      distinct: ['organization_id'],
    }),
    prisma.staff.findMany({
      // prisma-scan-allow-unbounded: same complete identity-to-school authority
      // decision as students/user_roles; DISTINCT bounds the returned schools.
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        OR: [{ user_id: subjectUserId }, { profile_id: subjectUserId }],
      },
      select: { organization_id: true },
      distinct: ['organization_id'],
    }),
  ]);

  if (
    !profile &&
    roleRows.length === 0 &&
    studentRows.length === 0 &&
    staffRows.length === 0
  ) {
    throw new NotFoundException('User not found in this tenant');
  }
  if (actor.organizationScope.tenantWide) return;

  // A NULL role is tenant-wide authority/provenance, not an unknown school.
  // School-scoped callers cannot administer that target identity.
  if (roleRows.some((row) => row.organization_id === null)) {
    throw new ForbiddenException(
      'The GDPR subject is not confined to the caller organization scope',
    );
  }

  const subjectOrganizations = new Set<string>();
  if (profile?.organization_id) {
    subjectOrganizations.add(profile.organization_id);
  }
  for (const row of [...roleRows, ...studentRows, ...staffRows]) {
    if (row.organization_id) subjectOrganizations.add(row.organization_id);
  }
  if (
    subjectOrganizations.size === 0 ||
    [...subjectOrganizations].some(
      (organizationId) =>
        !scopeCoversOrganization(actor.organizationScope!, organizationId),
    )
  ) {
    throw new ForbiddenException(
      'The GDPR subject is not confined to the caller organization scope',
    );
  }
}
