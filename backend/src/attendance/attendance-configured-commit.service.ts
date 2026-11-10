import { ForbiddenException, Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import { resolveAuthorizedAttendanceClassOrganization } from './attendance-class-ownership.helper';
import { runAttendanceSerializableTransaction } from './attendance-serializable-transaction.helper';
import {
  ATTENDANCE_CONFIGURED_FEATURE,
  ATTENDANCE_OPEN_INTENT_MIGRATION,
  isUniqueViolation,
} from './attendance-intent.helper';
import {
  CONFIGURED_SESSION_SELECT,
  ConfiguredSessionRow,
} from './attendance-configured-session.helper';
import {
  COMMIT_SELECT,
  CommitView,
  commitDbRefusal,
  sameCommitRequest,
  toCommitView,
} from './attendance-configured-commit.helper';
import {
  assertCompleteMarks,
  loadRosterLearnerIds,
} from './attendance-configured-commit-roster.helper';
import { CommitConfiguredSessionDto } from './dto/attendance-configured-commit.dto';
import { writeCommit } from './attendance-configured-commit-write.helper';
import { assertMarksEnabled } from './attendance-status-enablement.helper';

/**
 * Commit a configured session (BP-ATTENDANCE-COMMIT-001, FR-006..FR-009).
 * One append-only commit per intent and one per session, with the single server
 * effect_id. A stale roster, a changed policy or an incomplete mark set refuses.
 */
@Injectable()
export class AttendanceConfiguredCommitService {
  constructor(private readonly prisma: PrismaService) {}

  commit(
    actorId: string,
    tenantId: string,
    roles: string[],
    sessionId: string,
    dto: CommitConfiguredSessionDto,
  ): Promise<CommitView> {
    return requireAppliedSchema(
      ATTENDANCE_CONFIGURED_FEATURE,
      ATTENDANCE_OPEN_INTENT_MIGRATION,
      async () => {
        const session = await this.prisma.attendance_sessions.findFirst({
          where: { id: sessionId, tenant_id: tenantId },
          select: CONFIGURED_SESSION_SELECT,
        });
        if (!session) {
          throw new DomainException(
            ErrorCode.ATTENDANCE_SESSION_NOT_FOUND,
            'Attendance session not found',
          );
        }
        // The session's school must be the school the actor is authorized for.
        const classOrg = await resolveAuthorizedAttendanceClassOrganization(
          this.prisma,
          actorId,
          session.cohort_id,
          tenantId,
          roles,
        );
        if (classOrg !== session.organization_id) {
          throw new ForbiddenException(
            'Attendance class is outside your scope',
          );
        }
        const scope = { tenantId, organizationId: session.organization_id };
        const replay = await this.commitByIntent(sessionId, scope, dto);
        if (replay) return replay;
        await this.assertCommittable(
          session,
          scope.organizationId,
          tenantId,
          dto,
        );

        const roster = await loadRosterLearnerIds(
          this.prisma,
          tenantId,
          scope.organizationId,
          sessionId,
        );
        assertCompleteMarks(roster, dto.marks);

        try {
          const commit = await runAttendanceSerializableTransaction(
            this.prisma,
            (tx) =>
              writeCommit(tx, {
                actorId,
                tenantId,
                organizationId: scope.organizationId,
                sessionId,
                dto,
              }),
          );
          return toCommitView(commit);
        } catch (error) {
          const refusal = commitDbRefusal(error);
          if (refusal) throw refusal;
          if (!isUniqueViolation(error)) throw error;
          // Lost race on the same intent returns the one commit; another intent
          // that committed this session first is a closed session.
          const winner = await this.commitByIntent(sessionId, scope, dto);
          if (winner) return winner;
          throw new DomainException(
            ErrorCode.ATTENDANCE_SESSION_COMMITTED,
            'This session is already committed',
          );
        }
      },
    );
  }

  /** A replayed intent: the same commit, or a conflict when the request differs. */
  private async commitByIntent(
    sessionId: string,
    scope: { tenantId: string; organizationId: string },
    dto: CommitConfiguredSessionDto,
  ): Promise<CommitView | null> {
    const commit = await this.prisma.attendance_commits.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        intent_id: dto.intent_id,
      },
      select: COMMIT_SELECT,
    });
    if (!commit) return null;
    const same = await sameCommitRequest(
      this.prisma,
      scope.tenantId,
      scope.organizationId,
      commit,
      sessionId,
      dto,
    );
    if (!same) {
      throw new DomainException(
        ErrorCode.ATTENDANCE_INTENT_CONFLICT,
        'This intent was already used for a different commit',
      );
    }
    return toCommitView(commit);
  }

  /** Refuse unless the session is open, the policy is published and unchanged, and the roster is current. */
  private async assertCommittable(
    session: ConfiguredSessionRow,
    organizationId: string,
    tenantId: string,
    dto: CommitConfiguredSessionDto,
  ): Promise<void> {
    if (session.status !== 'open') {
      throw new DomainException(
        ErrorCode.ATTENDANCE_SESSION_COMMITTED,
        'This session is already committed',
      );
    }
    const published = await this.prisma.attendance_policy_versions.findFirst({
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
      );
    }
    if (dto.base_roster_version !== session.roster_version) {
      throw new DomainException(
        ErrorCode.ATTENDANCE_ROSTER_CONFLICT,
        'The session roster changed since the marks were taken; reload and review',
      );
    }
    assertMarksEnabled(published.configuration, dto.marks);
  }
}
