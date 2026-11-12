import { ForbiddenException } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { operationalSchoolExists } from '../common/operational-school-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

const SCHOOL_CONTEXT_MESSAGE =
  'An authorized school context is required for timetable versions';

/**
 * The one leaf school a timetable request acts in (ADR-006): the school the
 * capability-holding assignment rows cover. The profile school must be inside that
 * scope; a multi-school role with no profile school is refused rather than guessed.
 */
export async function timetableVersionSchool(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
): Promise<string> {
  const profile = await prisma.profiles.findUnique({
    where: { id: actorId },
    select: { tenant_id: true, organization_id: true, school_id: true },
  });
  if (!profile || profile.tenant_id !== tenantId) {
    throw new ForbiddenException(SCHOOL_CONTEXT_MESSAGE);
  }
  const profileSchool = profile.organization_id ?? profile.school_id;
  let school: string | null = null;
  if (profileSchool) {
    if (!scope.tenantWide && !scope.organizationIds.includes(profileSchool)) {
      throw new ForbiddenException(SCHOOL_CONTEXT_MESSAGE);
    }
    school = profileSchool;
  } else if (!scope.tenantWide && scope.organizationIds.length === 1) {
    school = scope.organizationIds[0];
  }
  if (!school) throw new ForbiddenException(SCHOOL_CONTEXT_MESSAGE);
  if (!(await operationalSchoolExists(prisma, tenantId, school))) {
    throw new ForbiddenException(SCHOOL_CONTEXT_MESSAGE);
  }
  return school;
}
