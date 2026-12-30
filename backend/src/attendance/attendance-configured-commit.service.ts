import { ForbiddenException, Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { SchoolCapabilityGrant } from '../auth/role-grants/school-capability-grants.helper';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
import { runAttendanceSerializableTransaction } from './attendance-serializable-transaction.helper';
import {
  ATTENDANCE_CONFIGURED_FEATURE,
  ATTENDANCE_OPEN_INTENT_MIGRATION,
  isUniqueViolation,
} from './attendance-intent.helper';
import { CONFIGURED_SESSION_SELECT } from './attendance-configured-session.helper';
import {
  COMMIT_SELECT,
  CommitRow,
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
import { assertConfiguredSessionCommittable } from './attendance-configured-commit-guard.helper';
import {
  applyRosterDrift,
  RosterDrift,
  rosterDriftConflict,
} from './attendance-configured-roster-drift.helper';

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
    grants: readonly SchoolCapabilityGrant[],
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
        const classOrg = await resolveGrantedAttendanceCohort(
          this.prisma,
          actorId,
          tenantId,
          session.cohort_id,
          grants,
        );
        if (classOrg !== session.organization_id) {
          throw new ForbiddenException(
            'Attendance class is outside your scope',
          );
        }
        const scope = { tenantId, organizationId: session.organization_id };
        const replay = await this.commitByIntent(sessionId, scope, dto);
        if (replay) return replay;
        await assertConfiguredSessionCommittable(
          this.prisma,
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

        let outcome: CommitRow | RosterDrift;
        try {
          // Drift (a learner joined or left since open) and the write share one
          // serializable unit: the commit lands only on the current enrolment.
          outcome = await runAttendanceSerializableTransaction(
            this.prisma,
            async (tx) =>
              (await applyRosterDrift(tx, scope, session, roster)) ??
              writeCommit(this.prisma, tx, {
                actorId,
                tenantId,
                organizationId: scope.organizationId,
                sessionId,
                dto,
              }),
          );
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
        if ('added_count' in outcome) {
          throw rosterDriftConflict(dto.base_roster_version, outcome);
        }
        return toCommitView(outcome);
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
}
