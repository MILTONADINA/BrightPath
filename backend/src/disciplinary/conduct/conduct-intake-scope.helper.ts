import { PrismaService } from '../../prisma/prisma.service';
import {
  requiredOrganizationRecordScopeWhere,
  resolveActorCapabilityOrganizationScope,
} from '../../common/organization-scope.helper';
import { DISCIPLINE_READ_ROLES } from '../disciplinary-access';

/**
 * AZ-037 / INV-TENANCY-040 / FR-020: the learner a conduct report names by id
 * is read only inside the schools where the caller holds a discipline role.
 * Prisma runs as service_role (RLS bypassed) and RolesGuard only proves that
 * SOME role row admits the route, so the school leaf is predicated in the
 * learner read itself. A caller with no discipline role row is a 403 (before
 * any learner read); a learner of another school resolves to `null`, which
 * callers answer exactly like an unknown id.
 */
export async function findIntakeLearnerInActorSchool(
  prisma: Pick<PrismaService, 'students' | 'user_roles'>,
  tenantId: string,
  actorId: string,
  studentId: string,
) {
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    actorId,
    DISCIPLINE_READ_ROLES,
  );
  return prisma.students.findFirst({
    where: {
      id: studentId,
      tenant_id: tenantId,
      deleted_at: null,
      ...requiredOrganizationRecordScopeWhere(scope),
    },
    select: { id: true, organization_id: true },
  });
}
