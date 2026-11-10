import type { PrismaService } from '../../prisma/prisma.service';
import type { TvetCompetencyRuleVersion } from './tvet-competency-rule';
import { parseTvetCompetencyRule } from './tvet-competency-rule-parse';
import type { TvetCompetencySchool } from './tvet-competency-scope';

/**
 * FR-012: the award rule in force for a programme is the highest approved
 * rule version of this school bound to that programme that carries an award
 * rule. None -> null, which the caller reports as "no_rule".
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
    select: { id: true, version_no: true, definition: true },
  });
  if (!row) return null;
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
