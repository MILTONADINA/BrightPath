import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { AuditService } from '../audit/audit.service';
import type { GradeReadCaller } from './grades-read-authorization.helper';
import type {
  ActivateAwardRuleDto,
  PublishAwardProjectionDto,
} from './dto/award-projection.dto';
import {
  AWARD_AUDIENCE,
  awardProjectionOutcome,
} from './award-projection.helper';

/** Append-only award rule activation with replay/race handling (FR-021). */
export async function commitRule(
  prisma: PrismaService,
  audit: AuditService,
  tenantId: string,
  caller: GradeReadCaller,
  dto: ActivateAwardRuleDto,
) {
  try {
    return await prisma.$transaction(async (tx) => {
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
      await audit.logAwait(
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
    const raced = await prisma.transcript_award_rules.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (raced) return assertSameRule(raced, dto);
    throw new ConflictException(
      'A concurrent award rule activation won this version',
    );
  }
}

export interface CommitProjectionInput {
  tenantId: string;
  caller: GradeReadCaller;
  dto: PublishAwardProjectionDto;
  rule: { rule_version_no: number };
  decision: { id: string };
  outcome: ReturnType<typeof awardProjectionOutcome>;
}

/** Append-only projection write with replay/race handling (FR-025). */
export async function commitProjection(
  prisma: PrismaService,
  audit: AuditService,
  input: CommitProjectionInput,
) {
  const { tenantId, caller, dto, rule, decision, outcome } = input;
  try {
    return await prisma.$transaction(async (tx) => {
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
      await audit.logAwait(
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
    const raced = await prisma.transcript_award_projections.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (raced) return assertSameProjection(raced, dto);
    throw new ConflictException(
      'A concurrent award projection won this version',
    );
  }
}

export function assertSameRule<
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

export function assertSameProjection<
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

export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
