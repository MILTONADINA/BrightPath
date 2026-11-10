import { ForbiddenException, Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import { resolveAuthorizedAttendanceClassOrganization } from './attendance-class-ownership.helper';
import {
  ATTENDANCE_CONFIGURED_FEATURE,
  ATTENDANCE_CORRECTIONS_MIGRATION,
  isUniqueViolation,
} from './attendance-intent.helper';
import {
  COMMIT_SELECT,
  CommitRow,
} from './attendance-configured-commit.helper';
import {
  CORRECTION_SELECT,
  CorrectionView,
  DAY_MS,
  correctionWindowDays,
  toCorrectionView,
} from './attendance-correction.helper';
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
    roles: string[],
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
        const classOrg = await resolveAuthorizedAttendanceClassOrganization(
          this.prisma,
          actorId,
          session.cohort_id,
          tenantId,
          roles,
        );
        if (classOrg !== organizationId) {
          throw new ForbiddenException(
            'Attendance class is outside your scope',
          );
        }
        const replay = await this.correctionByIntent(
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
        return this.appendCorrection(
          actorId,
          tenantId,
          organizationId,
          commit,
          dto,
        );
      },
    );
  }

  /** The correction this intent appended, or null. A different request on it is a conflict. */
  private async correctionByIntent(
    tenantId: string,
    organizationId: string,
    commit: CommitRow,
    dto: CorrectAttendanceMarkDto,
  ): Promise<CorrectionView | null> {
    const row = await this.prisma.attendance_corrections.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        intent_id: dto.intent_id,
      },
      select: CORRECTION_SELECT,
    });
    if (!row) return null;
    if (
      row.commit_id !== commit.id ||
      row.learner_id !== dto.learner_id ||
      row.status !== dto.status ||
      row.reason !== dto.reason.trim()
    ) {
      throw new DomainException(
        ErrorCode.ATTENDANCE_INTENT_CONFLICT,
        'This intent was already used for a different correction',
      );
    }
    return toCorrectionView(row);
  }

  private async appendCorrection(
    actorId: string,
    tenantId: string,
    organizationId: string,
    commit: CommitRow,
    dto: CorrectAttendanceMarkDto,
  ): Promise<CorrectionView> {
    const latest = await this.prisma.attendance_corrections.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        commit_id: commit.id,
        learner_id: dto.learner_id,
      },
      select: { version_no: true },
      orderBy: { version_no: 'desc' },
    });
    try {
      const row = await this.prisma.attendance_corrections.create({
        data: {
          tenant_id: tenantId,
          organization_id: organizationId,
          commit_id: commit.id,
          session_id: commit.session_id,
          learner_id: dto.learner_id,
          intent_id: dto.intent_id,
          version_no: (latest?.version_no ?? 1) + 1,
          status: dto.status,
          reason: dto.reason.trim(),
          policy_version_id: commit.policy_version_id,
          corrected_by: actorId,
        },
        select: CORRECTION_SELECT,
      });
      return toCorrectionView(row);
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      // A concurrent correction took this version number, or the same intent won.
      // The same intent returns its own correction; anything else is a lost race.
      const winner = await this.correctionByIntent(
        tenantId,
        organizationId,
        commit,
        dto,
      );
      if (winner) return winner;
      throw new DomainException(
        ErrorCode.ATTENDANCE_CORRECTION_CONFLICT,
        'Another correction of this mark was recorded concurrently; reload and review',
      );
    }
  }
}
