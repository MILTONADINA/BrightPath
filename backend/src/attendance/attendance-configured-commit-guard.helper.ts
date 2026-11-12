import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { ConfiguredSessionRow } from './attendance-configured-session.helper';
import { assertMarksEnabled } from './attendance-status-enablement.helper';
import { CommitConfiguredSessionDto } from './dto/attendance-configured-commit.dto';

/**
 * Refuse unless the session is open, the policy is published and unchanged, and
 * the roster is current (FR-006, FR-007). A roster or policy conflict carries both
 * versions (the submitted base and the current one) so the client can keep its
 * local intent and reload; the committed aggregate is never overwritten.
 */
export async function assertConfiguredSessionCommittable(
  prisma: PrismaService,
  session: ConfiguredSessionRow,
  organizationId: string,
  tenantId: string,
  dto: CommitConfiguredSessionDto,
): Promise<void> {
  if (session.status !== 'open') {
    throw new DomainException(
      ErrorCode.ATTENDANCE_SESSION_COMMITTED,
      'This session is already committed',
      { session_id: session.id },
    );
  }
  const published = await prisma.attendance_policy_versions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      status: 'published',
    },
    select: { id: true, configuration: true },
  });
  if (!published) {
    throw new DomainException(
      ErrorCode.ATTENDANCE_POLICY_NOT_CONFIGURED,
      'No published attendance policy; commits are refused until one is published',
    );
  }
  if (
    published.id !== session.policy_version_id ||
    dto.policy_version_id !== session.policy_version_id
  ) {
    throw new DomainException(
      ErrorCode.ATTENDANCE_POLICY_CONFLICT,
      'The attendance policy changed since the session was opened',
      {
        submitted_policy_version_id: dto.policy_version_id,
        session_policy_version_id: session.policy_version_id,
        current_policy_version_id: published.id,
      },
    );
  }
  if (dto.base_roster_version !== session.roster_version) {
    throw new DomainException(
      ErrorCode.ATTENDANCE_ROSTER_CONFLICT,
      'The session roster changed since the marks were taken; reload and review',
      {
        base_roster_version: dto.base_roster_version,
        current_roster_version: session.roster_version,
      },
    );
  }
  assertMarksEnabled(published.configuration, dto.marks);
}
