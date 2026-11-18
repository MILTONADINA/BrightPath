import { ForbiddenException, Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { SchoolCapabilityGrant } from '../auth/role-grants/school-capability-grants.helper';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
import {
  ATTENDANCE_CONFIGURED_FEATURE,
  ATTENDANCE_CORRECTIONS_MIGRATION,
} from './attendance-intent.helper';
import { COMMIT_SELECT } from './attendance-configured-commit.helper';
import {
  CorrectionView,
  DAY_MS,
  correctionWindowDays,
} from './attendance-correction.helper';
import {
  appendCorrection,
  assertCorrectionStatusEnabled,
  correctionByIntent,
} from './attendance-correction-write.helper';
import { CorrectAttendanceMarkDto } from './dto/attendance-correction.dto';

/**
 * Corrections of a committed mark (BP-ATTENDANCE-CORRECT-001, FR-010). Each correction
 * appends one reasoned version; the commit's own mark is never rewritten. Corrections
 * close after the published policy's correction window, and an unconfigured window
 * refuses with the same 409 as an unconfigured policy.
 */
@Injectable()
export class AttendanceCorrectionService {
  constructor(private readonly prisma: PrismaService) {}

  correct(
    actorId: string,
    tenantId: string,
    grants: readonly SchoolCapabilityGrant[],
    commitId: string,
    dto: CorrectAttendanceMarkDto,
  ): Promise<CorrectionView> {
    return requireAppliedSchema(
      ATTENDANCE_CONFIGURED_FEATURE,
      ATTENDANCE_CORRECTIONS_MIGRATION,
      async () => {
        const commit = await this.prisma.attendance_commits.findFirst({
          where: { id: commitId, tenant_id: tenantId },
          select: COMMIT_SELECT,
        });
        if (!commit) {
          throw new DomainException(
            ErrorCode.ATTENDANCE_COMMIT_NOT_FOUND,
            'Attendance commit not found',
          );
        }
        const organizationId = commit.organization_id;
        const session = await this.prisma.attendance_sessions.findFirst({
          where: {
            id: commit.session_id,
            tenant_id: tenantId,
            organization_id: organizationId,
          },
          select: { cohort_id: true },
        });
        if (!session) {
          throw new DomainException(
            ErrorCode.ATTENDANCE_SESSION_NOT_FOUND,
            'Attendance session not found',
          );
        }
        // Authority is re-checked now, not at commit time: a removed assignment refuses.
        const classOrg = await resolveGrantedAttendanceCohort(
          this.prisma,
          actorId,
          tenantId,
          session.cohort_id,
          grants,
        );
        if (classOrg !== organizationId) {
          throw new ForbiddenException(
            'Attendance class is outside your scope',
          );
        }
        const replay = await correctionByIntent(
          this.prisma,
          tenantId,
          organizationId,
          commit,
          dto,
        );
        if (replay) return replay;

        const window = await correctionWindowDays(
          this.prisma,
          tenantId,
          organizationId,
        );
        if (Date.now() > commit.committed_at.getTime() + window * DAY_MS) {
          throw new DomainException(
            ErrorCode.ATTENDANCE_CORRECTION_WINDOW_CLOSED,
            'The correction window for this commit has closed',
          );
        }
        const mark = await this.prisma.attendance_commit_marks.findFirst({
          where: {
            tenant_id: tenantId,
            organization_id: organizationId,
            commit_id: commit.id,
            learner_id: dto.learner_id,
          },
          select: { learner_id: true },
        });
        if (!mark) {
          throw new DomainException(
            ErrorCode.ATTENDANCE_MARK_NOT_FOUND,
            'The learner has no committed mark in this commit',
          );
        }
        await assertCorrectionStatusEnabled(
          this.prisma,
          tenantId,
          organizationId,
          commit.policy_version_id,
          dto.status,
        );
        return appendCorrection(
          this.prisma,
          actorId,
          tenantId,
          organizationId,
          commit,
          dto,
        );
      },
    );
  }
}
