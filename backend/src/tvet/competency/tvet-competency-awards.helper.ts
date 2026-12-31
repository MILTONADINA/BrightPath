import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { stripTvetDigest } from './tvet-competency-attempts.helper';
import { writeTvetCompetencyAudit } from './tvet-competency-audit.helper';
import type { TvetAwardDecisionPlan } from './tvet-competency-award';
import type { TvetCompetencyRuleVersion } from './tvet-competency-rule';
import { parseTvetCompetencyRule } from './tvet-competency-rule-parse';
import { assertCompetencyPublicationCurrent } from './tvet-rule-publication.helper';
import {
  tvetCompetencyJson,
  type TvetCompetencySchool,
} from './tvet-competency-scope';

/**
 * FR-012: the award rule in force for a programme is the highest approved
 * rule version of this school bound to that programme that carries an award
 * rule. None -> null, which the caller reports as "no_rule".
 * A selected publication outside its window refuses; no fallback policy is invented.
 */
export async function loadTvetAwardRule(
  prisma: PrismaService,
  school: TvetCompetencySchool,
  programId: string,
): Promise<TvetCompetencyRuleVersion | null> {
  const row = await prisma.competency_rule_versions.findFirst({
    where: {
      tenant_id: school.tenantId,
      organization_id: school.organizationId,
      program_id: programId,
      approved_at: { not: null },
    },
    orderBy: [{ approved_at: 'desc' }, { version_no: 'desc' }],
    select: {
      id: true,
      version_no: true,
      definition: true,
      effective_from: true,
      effective_until: true,
    },
  });
  if (!row) return null;
  assertCompetencyPublicationCurrent(row);
  const rule = parseTvetCompetencyRule(row.id, row.version_no, row.definition);
  return rule.awardRule ? rule : null;
}

export async function latestTvetAwardDecision(
  prisma: PrismaService,
  school: TvetCompetencySchool,
  studentId: string,
  programId: string,
) {
  return prisma.competency_award_decisions.findFirst({
    where: {
      tenant_id: school.tenantId,
      organization_id: school.organizationId,
      student_id: studentId,
      program_id: programId,
    },
    orderBy: { created_at: 'desc' },
    select: { id: true },
  });
}

export const TVET_AWARD_DECISION_SELECT = {
  id: true,
  student_id: true,
  program_id: true,
  rule_version_id: true,
  decision: true,
  evidence_set: true,
  reason: true,
  decided_by: true,
  supersedes: true,
  created_at: true,
  request_digest: true,
} as const;

/** Inserts one immutable award decision and its audit row in the same tx. */
export async function insertTvetAwardDecision(
  tx: Prisma.TransactionClient,
  school: TvetCompetencySchool,
  userId: string,
  input: {
    studentId: string;
    programId: string;
    plan: TvetAwardDecisionPlan;
    reason: string;
    staffId: string;
    intentId: string;
    digest: string;
  },
) {
  const { plan } = input;
  const row = await tx.competency_award_decisions.create({
    data: {
      tenant_id: school.tenantId,
      organization_id: school.organizationId,
      student_id: input.studentId,
      program_id: input.programId,
      rule_version_id: plan.ruleVersionId,
      decision: plan.decision,
      evidence_set: tvetCompetencyJson(plan.evidenceOutcomeIds),
      reason: input.reason,
      decided_by: input.staffId,
      supersedes: plan.supersedes,
      intent_id: input.intentId,
      request_digest: input.digest,
    },
    select: TVET_AWARD_DECISION_SELECT,
  });
  await writeTvetCompetencyAudit(
    tx,
    school,
    userId,
    'tvet.competency.award.decide',
    'competency_award_decisions',
    row.id,
    {
      decision: plan.decision,
      rule_version_id: plan.ruleVersionId,
      supersedes: plan.supersedes,
    },
  );
  return stripTvetDigest(row);
}
