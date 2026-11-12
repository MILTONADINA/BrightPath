import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateStandingDecisionDto } from './dto/academic-standing-decision.dto';
import { standingDecisionProjection } from './academic-standing-decision.helper';
import {
  assertStudentGradeAccess,
  type GradeReadCaller,
} from './grades-read-authorization.helper';
import {
  assertCurrentStaffAtStudentSchool,
  hasStandingStaffRole,
} from './transcript-student-scope.helper';

/**
 * FR-023 / US-90.12: records academic standing decisions. Each decision is appended
 * with the next decision_no for the learner, in the same transaction as its audit row.
 * The actor must be current staff at the learner's own school (US-90.12) before any write.
 */
@Injectable()
export class AcademicStandingDecisionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async decide(
    tenantId: string,
    caller: GradeReadCaller,
    dto: CreateStandingDecisionDto,
  ) {
    const noticeAt = new Date(dto.notice_issued_at);
    const appealDeadline = new Date(dto.appeal_deadline);
    if (appealDeadline.getTime() <= noticeAt.getTime()) {
      throw new UnprocessableEntityException({
        code: 'STANDING.APPEAL.DEADLINE_BEFORE_NOTICE',
        message: 'the appeal deadline must fall after notice is issued',
      });
    }
    await assertCurrentStaffAtStudentSchool(
      this.prisma,
      tenantId,
      caller,
      dto.student_id,
    );
    const replay = await this.findByIntent(tenantId, dto.intent_id);
    if (replay)
      return this.assertSameDecision(replay, dto, noticeAt, appealDeadline);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const last = await tx.academic_standing_decisions.findFirst({
          where: { tenant_id: tenantId, student_id: dto.student_id },
          orderBy: { decision_no: 'desc' },
          select: { decision_no: true },
        });
        const row = await tx.academic_standing_decisions.create({
          data: {
            tenant_id: tenantId,
            student_id: dto.student_id,
            intent_id: dto.intent_id,
            decision_no: (last?.decision_no ?? 0) + 1,
            standing_code: dto.standing_code,
            programme_rule_ref: dto.programme_rule_ref,
            evidence_ref: dto.evidence_ref,
            reason: dto.reason,
            notice_issued_at: noticeAt,
            appeal_deadline: appealDeadline,
            decided_by: caller.userId,
          },
        });
        await this.audit.logAwait(
          {
            tenantId,
            userId: caller.userId,
            action: 'CREATE',
            resourceType: 'AcademicStandingDecision',
            resourceId: row.id,
            changes: {
              decision_no: row.decision_no,
              standing_code: dto.standing_code,
              programme_rule_ref: dto.programme_rule_ref,
              appeal_deadline: appealDeadline.toISOString(),
            },
          },
          { tx },
        );
        return row;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.findByIntent(tenantId, dto.intent_id);
      if (raced)
        return this.assertSameDecision(raced, dto, noticeAt, appealDeadline);
      throw new ConflictException('A standing decision conflict occurred');
    }
  }

  /** Minimum standing projection of the learner's latest decision (no GPA, no support data). */
  async latestProjection(
    tenantId: string,
    caller: GradeReadCaller,
    studentId: string,
  ) {
    // Deciding staff are checked at the learner's school; a teacher, parent or student
    // keeps the relationship check.
    if (hasStandingStaffRole(caller)) {
      await assertCurrentStaffAtStudentSchool(
        this.prisma,
        tenantId,
        caller,
        studentId,
      );
    } else {
      await assertStudentGradeAccess(this.prisma, tenantId, studentId, caller);
    }
    const row = await this.prisma.academic_standing_decisions.findFirst({
      where: { tenant_id: tenantId, student_id: studentId },
      orderBy: { decision_no: 'desc' },
    });
    if (!row) {
      throw new NotFoundException({
        code: 'STANDING.DECISION.NONE',
        message: 'no academic standing decision exists for this learner',
      });
    }
    return standingDecisionProjection(row);
  }

  private findByIntent(tenantId: string, intentId: string) {
    return this.prisma.academic_standing_decisions.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }

  private assertSameDecision<
    T extends {
      student_id: string;
      standing_code: string;
      programme_rule_ref: string;
      evidence_ref: string;
      reason: string;
      notice_issued_at: Date;
      appeal_deadline: Date;
    },
  >(
    existing: T,
    dto: CreateStandingDecisionDto,
    noticeAt: Date,
    appealDeadline: Date,
  ): T {
    if (
      existing.student_id !== dto.student_id ||
      existing.standing_code !== dto.standing_code ||
      existing.programme_rule_ref !== dto.programme_rule_ref ||
      existing.evidence_ref !== dto.evidence_ref ||
      existing.reason !== dto.reason ||
      existing.notice_issued_at.getTime() !== noticeAt.getTime() ||
      existing.appeal_deadline.getTime() !== appealDeadline.getTime()
    ) {
      throw new ConflictException(
        'This intent_id was already used for a different standing decision',
      );
    }
    return existing;
  }
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
