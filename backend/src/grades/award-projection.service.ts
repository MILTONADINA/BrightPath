import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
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
import {
  AWARD_AUDIENCE,
  awardProjectionOutcome,
} from './award-projection.helper';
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
    try {
      return await this.prisma.$transaction(async (tx) => {
        const latest = await tx.transcript_award_rules.findFirst({
          where: { tenant_id: tenantId, award_code: dto.award_code },
          orderBy: { rule_version_no: 'desc' },
          select: { rule_version_no: true },
        });
        const row = await tx.transcript_award_rules.create({
          data: {
            tenant_id: tenantId,
            award_code: dto.award_code,
            rule_version_no: (latest?.rule_version_no ?? 0) + 1,
            intent_id: dto.intent_id,
            eligibility: dto.eligibility,
            exclusions: dto.exclusions,
            ties: dto.ties,
            correction: dto.correction,
            consent: dto.consent,
            audience: dto.audience,
            publication: dto.publication,
            approved_by: caller.userId,
          },
        });
        await this.audit.logAwait(
          {
            tenantId,
            userId: caller.userId,
            action: 'CREATE',
            resourceType: 'TranscriptAwardRule',
            resourceId: row.id,
            changes: {
              award_code: dto.award_code,
              rule_version_no: row.rule_version_no,
              audience: dto.audience,
            },
          },
          { tx },
        );
        return row;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.prisma.transcript_award_rules.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      });
      if (raced) return assertSameRule(raced, dto);
      throw new ConflictException(
        'A concurrent award rule activation won this version',
      );
    }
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
    try {
      return await this.prisma.$transaction(async (tx) => {
        const last = await tx.transcript_award_projections.findFirst({
          where: {
            tenant_id: tenantId,
            student_id: dto.student_id,
            award_code: dto.award_code,
          },
          orderBy: { projection_no: 'desc' },
          select: { projection_no: true },
        });
        const row = await tx.transcript_award_projections.create({
          data: {
            tenant_id: tenantId,
            student_id: dto.student_id,
            award_code: dto.award_code,
            projection_no: (last?.projection_no ?? 0) + 1,
            intent_id: dto.intent_id,
            rule_version_no: rule.rule_version_no,
            decision_id: decision.id,
            outcome: outcome.outcome,
            withheld_reason: outcome.withheld_reason,
            audience: AWARD_AUDIENCE,
            published: outcome.published,
            created_by: caller.userId,
          },
        });
        await this.audit.logAwait(
          {
            tenantId,
            userId: caller.userId,
            action: 'CREATE',
            resourceType: 'TranscriptAwardProjection',
            resourceId: row.id,
            changes: {
              award_code: dto.award_code,
              rule_version_no: rule.rule_version_no,
              outcome: outcome.outcome,
              withheld_reason: outcome.withheld_reason,
            },
          },
          { tx },
        );
        return row;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.prisma.transcript_award_projections.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      });
      if (raced) return assertSameProjection(raced, dto);
      throw new ConflictException(
        'A concurrent award projection won this version',
      );
    }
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

function assertSameRule<
  T extends { award_code: string; eligibility: string; audience: string },
>(existing: T, dto: ActivateAwardRuleDto): T {
  if (
    existing.award_code !== dto.award_code ||
    existing.eligibility !== dto.eligibility ||
    existing.audience !== dto.audience
  ) {
    throw new ConflictException(
      'This intent_id was already used for a different award rule',
    );
  }
  return existing;
}

function assertSameProjection<
  T extends { student_id: string; award_code: string },
>(existing: T, dto: PublishAwardProjectionDto): T {
  if (
    existing.student_id !== dto.student_id ||
    existing.award_code !== dto.award_code
  ) {
    throw new ConflictException(
      'This intent_id was already used for a different award projection',
    );
  }
  return existing;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
