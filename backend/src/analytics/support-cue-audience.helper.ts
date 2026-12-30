import { ForbiddenException, Logger } from '@nestjs/common';
import { liveSchoolRoleGrants } from '../auth/role-grants/role-grant.resolver';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { assignedSectionIds } from './participation-assignment.helper';

/** More sections or learners than these are refused, never cut short. */
const SECTION_BOUND = 500;
const LEARNER_BOUND = 2000;

/**
 * Whose support cues the review capability holder may see at one school leaf
 * (feature 63 Data Ownership, Scope). Null: every learner of the leaf, for a
 * live `school_administrator` role grant there. Undefined: no class
 * assignment, so nothing. Otherwise the learners enrolled this academic year
 * in an assigned section. Every other role takes the narrow branch.
 */
export async function supportCueAudience(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  actorId: string,
): Promise<string[] | null | undefined> {
  const administrator = await liveSchoolRoleGrants(prisma, {
    tenantId,
    organizationId,
    principalId: actorId,
    roles: ['school_administrator'],
    now: new Date(),
  });
  if (administrator.length > 0) return null;
  const sections = await assignedSectionIds(
    prisma,
    tenantId,
    actorId,
    SECTION_BOUND,
  );
  if (sections === null) return overBound();
  if (sections.length === 0) return undefined;
  const enrolments = await prisma.student_enrollments.findMany({
    where: {
      tenant_id: tenantId,
      class_section_id: { in: sections },
      status: { in: ENROLLED_STATUSES },
      deleted_at: null,
      academic_years: { is: { tenant_id: tenantId, is_current: true } },
      // The learner's school: an assignment elsewhere reaches nobody here.
      students: {
        is: { tenant_id: tenantId, organization_id: organizationId },
      },
    },
    select: { student_id: true },
    distinct: ['student_id'],
    take: LEARNER_BOUND + 1,
  });
  if (enrolments.length > LEARNER_BOUND) return overBound();
  return [...new Set(enrolments.map((row) => row.student_id))];
}

/** Closed words only: no person, tenant or school. */
function overBound(): never {
  new Logger('SupportCueAudience').warn(
    'support_cue_audience_over_bound_total',
  );
  throw new ForbiddenException({ code: ErrorCode.OPERATION_NOT_PERMITTED });
}
