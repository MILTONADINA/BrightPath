import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { UserRole } from '../auth/roles.decorator';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { ResearchSchoolTimeRefusal } from './research-school-time.helper';

export function intervalInvalid(
  reason: ResearchSchoolTimeRefusal,
): DomainException {
  return new DomainException(
    ErrorCode.RESEARCH_INTERVAL_INVALID,
    'The school-local interval or timezone is not valid',
    { reason },
  );
}

export function noTimeZonePolicy(): DomainException {
  return new DomainException(
    ErrorCode.RESEARCH_RULE_NOT_CONFIGURED,
    'No school timezone policy is configured for this school',
    { pendingDecision: 'school timezone policy' },
  );
}

/** The school's current timezone policy (latest version), or null when none exists. */
export function latestTimeZonePolicy(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
) {
  return prisma.research_school_time_policies.findFirst({
    where: { tenant_id: tenantId, organization_id: organizationId },
    orderBy: { recorded_at: 'desc' },
  });
}

/**
 * Defence intervals are scheduled by the registrar of the project's school (the
 * registrar scope relationship). Deadline intervals are set by the assigned supervisor.
 */
export function hasRegistrarScope(
  context: UniversityAuthorizationContext,
  organizationId: string,
): boolean {
  return context.roleRows.some(
    (row) =>
      row.role === UserRole.REGISTRAR &&
      (row.organization_id === null || row.organization_id === organizationId),
  );
}
