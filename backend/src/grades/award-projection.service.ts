import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  assertStudentGradeAccess,
  type GradeReadCaller,
} from './grades-read-authorization.helper';
import {
  assertCurrentStaffAtStudentSchool,
  assertStudentInActorSchool,
  hasStandingStaffRole,
} from './transcript-student-scope.helper';
import {
  ActivateAwardRuleDto,
  PublishAwardProjectionDto,
} from './dto/award-projection.dto';
import { awardProjectionOutcome } from './award-projection.helper';
import {
  assertSameProjection,
  assertSameRule,
  commitProjection,
  commitRule,
} from './award-projection-commit.helper';
import type {
  AwardConsent,
  AwardStatus,
} from './recognition-disclosure.helper';

/**
 * FR-021 / US-90.11 (BP-BLUEPRINT-0589-001): activates append-only award rules and
 * publishes append-only award projections derived from the learner's latest award
 * decision (FR-025). The projection reads no GPA. Each write commits with its intent_id
 * and its audit row. The school predicate (ADR-006) applies to projections; a rule is a
 * tenant-level policy with no school in it.
 */
@Injectable()
export class AwardProjectionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async activateRule(
    tenantId: string,
    caller: GradeReadCaller,
    dto: ActivateAwardRuleDto,
  ) {
    const replay = await this.prisma.transcript_award_rules.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) return assertSameRule(replay, dto);
    return commitRule(this.prisma, this.audit, tenantId, caller, dto);
  }

  async publish(
    tenantId: string,
    caller: GradeReadCaller,
    dto: PublishAwardProjectionDto,
  ) {
    // ADR-006: publishing is a staff decision on a learner in the caller's school.
    await assertStudentInActorSchool(
      this.prisma,
      tenantId,
      caller.userId,
      dto.student_id,
    );
    const replay = await this.prisma.transcript_award_projections.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) return assertSameProjection(replay, dto);
    const rule = await this.prisma.transcript_award_rules.findFirst({
      where: { tenant_id: tenantId, award_code: dto.award_code },
      orderBy: { rule_version_no: 'desc' },
    });
    if (!rule) {
      throw new UnprocessableEntityException({
        code: 'AWARD.RULE.NOT_CONFIGURED',
        message: 'No approved award rule exists for this award',
      });
    }
    const decision = await this.prisma.transcript_award_decisions.findFirst({
      where: {
        tenant_id: tenantId,
        student_id: dto.student_id,
        award_code: dto.award_code,
      },
      orderBy: { recorded_seq: 'desc' },
    });
    if (!decision) {
      throw new UnprocessableEntityException({
        code: 'AWARD.DECISION.NONE',
        message:
          'No award decision exists for this learner; nothing is published',
      });
    }
    const outcome = awardProjectionOutcome({
      status: decision.status as AwardStatus,
      consent: decision.consent as AwardConsent,
    });
    return commitProjection(this.prisma, this.audit, {
      tenantId,
      caller,
      dto,
      rule,
      decision,
      outcome,
    });
  }

  /** The learner's award projections, newest first, at most 100. Never a GPA read. */
  async list(tenantId: string, caller: GradeReadCaller, studentId: string) {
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
    const rows = await this.prisma.transcript_award_projections.findMany({
      where: { tenant_id: tenantId, student_id: studentId },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
    if (rows.length === 0) {
      throw new NotFoundException({
        code: 'AWARD.PROJECTION.NONE',
        message: 'no award projection exists for this learner',
      });
    }
    return rows;
  }
}
