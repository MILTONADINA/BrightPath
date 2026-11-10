import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import type { GradeReadCaller } from './grades-read-authorization.helper';
import { assertCurrentStaffAtStudentSchool } from './transcript-student-scope.helper';
import {
  DecideStandingAppealDto,
  FileStandingAppealDto,
} from './dto/academic-standing-appeal.dto';
import {
  admitFiling,
  reviewerConflicts,
} from './academic-standing-appeal.helper';

/**
 * FR-028 (BP-BLUEPRINT-0594-001): files and decides appeals against academic standing
 * decisions. Only current staff of the learner's school (ADR-006) are admitted. A filing
 * is admitted on time, or late only with an exception the decider did not approve. A
 * reviewer who filed or decided is refused. One filing per decision; one outcome per
 * filing; both append-only, with the audit row in the same transaction.
 */
@Injectable()
export class AcademicStandingAppealService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async file(
    tenantId: string,
    caller: GradeReadCaller,
    decisionId: string,
    dto: FileStandingAppealDto,
  ) {
    const decision = await this.prisma.academic_standing_decisions.findFirst({
      where: { id: decisionId, tenant_id: tenantId },
    });
    if (!decision) throw new NotFoundException('Standing decision not found');
    await assertCurrentStaffAtStudentSchool(
      this.prisma,
      tenantId,
      caller,
      decision.student_id,
    );
    const replay = await this.prisma.academic_standing_appeals.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) {
      if (replay.kind !== 'filed' || replay.decision_id !== decisionId) {
        throw new ConflictException(
          'This intent_id was already used for a different appeal',
        );
      }
      return replay;
    }
    const admission = admitFiling({
      now: new Date(),
      appealDeadline: decision.appeal_deadline,
      exceptionReason: dto.deadline_exception_reason ?? null,
      filerId: caller.userId,
      deciderId: decision.decided_by,
    });
    if (!admission.admitted) {
      if (admission.code === 'APPEAL.EXCEPTION.CONFLICT') {
        throw new ConflictException({ code: admission.code });
      }
      throw new UnprocessableEntityException({ code: admission.code });
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.academic_standing_appeals.create({
          data: {
            tenant_id: tenantId,
            student_id: decision.student_id,
            decision_id: decisionId,
            intent_id: dto.intent_id,
            kind: 'filed',
            filed_after_deadline: admission.filedAfterDeadline,
            deadline_exception_reason: admission.filedAfterDeadline
              ? (dto.deadline_exception_reason ?? null)
              : null,
            actor_id: caller.userId,
          },
        });
        await this.audit.logAwait(
          {
            tenantId,
            userId: caller.userId,
            action: 'CREATE',
            resourceType: 'AcademicStandingAppeal',
            resourceId: row.id,
            changes: {
              decision_id: decisionId,
              filed_after_deadline: admission.filedAfterDeadline,
            },
          },
          { tx },
        );
        return row;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      throw new ConflictException(
        'An appeal is already filed for this standing decision',
      );
    }
  }

  async decide(
    tenantId: string,
    caller: GradeReadCaller,
    appealId: string,
    dto: DecideStandingAppealDto,
  ) {
    const filing = await this.prisma.academic_standing_appeals.findFirst({
      where: { id: appealId, tenant_id: tenantId, kind: 'filed' },
    });
    if (!filing) throw new NotFoundException('Appeal not found');
    await assertCurrentStaffAtStudentSchool(
      this.prisma,
      tenantId,
      caller,
      filing.student_id,
    );
    const replay = await this.prisma.academic_standing_appeals.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) {
      if (replay.kind !== 'outcome' || replay.appeal_id !== appealId) {
        throw new ConflictException(
          'This intent_id was already used for a different appeal outcome',
        );
      }
      return replay;
    }
    const decision = await this.prisma.academic_standing_decisions.findFirst({
      where: { id: filing.decision_id, tenant_id: tenantId },
      select: { decided_by: true },
    });
    if (!decision) throw new NotFoundException('Standing decision not found');
    if (
      reviewerConflicts({
        reviewerId: caller.userId,
        filerId: filing.actor_id,
        deciderId: decision.decided_by,
      })
    ) {
      throw new ConflictException({ code: 'APPEAL.REVIEWER.CONFLICT' });
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.academic_standing_appeals.create({
          data: {
            tenant_id: tenantId,
            student_id: filing.student_id,
            decision_id: filing.decision_id,
            intent_id: dto.intent_id,
            kind: 'outcome',
            appeal_id: appealId,
            outcome: dto.outcome,
            reason: dto.reason,
            actor_id: caller.userId,
          },
        });
        await this.audit.logAwait(
          {
            tenantId,
            userId: caller.userId,
            action: 'CREATE',
            resourceType: 'AcademicStandingAppealOutcome',
            resourceId: row.id,
            changes: { appeal_id: appealId, outcome: dto.outcome },
          },
          { tx },
        );
        return row;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      throw new ConflictException(
        'An outcome is already recorded for this appeal; outcomes are immutable',
      );
    }
  }
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
