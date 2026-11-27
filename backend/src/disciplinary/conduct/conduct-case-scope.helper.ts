import { NotFoundException } from '@nestjs/common';
import {
  resolveActorCapabilityOrganizationScope,
  scopeCoversOrganization,
  type UserRoleScopeReader,
} from '../../common/organization-scope.helper';
import { PrismaService } from '../../prisma/prisma.service';

const INCIDENT_NOT_FOUND = 'Incident not found';

/**
 * CONDUCT-SCOPE (FR-020, ADR-006, feature 60 "Data Ownership & Isolation"):
 * a conduct case id taken from the URL path is resolved by tenant first, and
 * that is not the caller's school. Prisma runs as service_role and bypasses
 * RLS, and RolesGuard only checks that SOME role row admits the route. So the
 * case's school must be covered by the caller's role rows for the exact
 * operation's role set; otherwise the answer is the same 404 as a missing case
 * (feature 60: "Foreign tenant or school case ids answer 404").
 *
 * Only staff paths exist today. Learner/guardian self-access is a separate,
 * unbuilt feature (feature 60 Assumptions, LB-04/LB-08), so no relationship
 * path admits a non-staff caller here.
 */
export async function assertConductCaseInActorSchool(
  prisma: UserRoleScopeReader,
  tenantId: string,
  actorId: string,
  organizationId: string | null | undefined,
  roles: readonly string[],
  notFoundMessage: string,
): Promise<string> {
  if (!organizationId) throw new NotFoundException(notFoundMessage);
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    actorId,
    roles,
  );
  if (!scopeCoversOrganization(scope, organizationId))
    throw new NotFoundException(notFoundMessage);
  return organizationId;
}

/**
 * Live incident of the tenant, its learner's school, and that school covered by
 * the caller's `roles` rows. Every miss is the same 404 (no existence leak).
 */
export async function loadIncidentInActorSchool(
  prisma: Pick<PrismaService, 'behavior_incidents' | 'students' | 'user_roles'>,
  tenantId: string,
  actorId: string,
  incidentId: string,
  roles: readonly string[],
): Promise<{ organization_id: string }> {
  const incident = await prisma.behavior_incidents.findFirst({
    where: { id: incidentId, tenant_id: tenantId, deleted_at: null },
    select: { student_id: true },
  });
  if (!incident) throw new NotFoundException(INCIDENT_NOT_FOUND);
  const student = await prisma.students.findFirst({
    where: { id: incident.student_id, tenant_id: tenantId, deleted_at: null },
    select: { organization_id: true },
  });
  const organization_id = await assertConductCaseInActorSchool(
    prisma,
    tenantId,
    actorId,
    student?.organization_id,
    roles,
    INCIDENT_NOT_FOUND,
  );
  return { organization_id };
}
