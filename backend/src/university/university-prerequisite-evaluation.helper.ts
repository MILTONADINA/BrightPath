import type { Prisma } from '@prisma/client';
import { readAchievementEvidence } from './university-catalogue-reads.helper';
import { evaluatePrerequisite } from '../academic/tertiary-registration.helper';

type Leaf = { tenant_id: string; organization_id: string };

export type EvaluationOutcome =
  'met' | 'unmet' | 'waived' | 'appeal_required' | 'stale_catalogue';

type EvidenceJson = {
  courseCode: string;
  achievementVersion: number;
  transferEquivalencyId?: string;
};

/** One prerequisite decision with the rule, catalogue version and exact evidence behind it. */
export type ExplainedDecision = {
  course_key: string;
  outcome: EvaluationOutcome;
  ruleVersion: number;
  catalogueVersion: number;
  evidence: EvidenceJson[];
  correction: string;
};

export interface PrerequisiteEvaluationResult {
  status: 'evaluated' | 'replayed';
  decision_id: string;
  course_key: string;
  course_version: number;
  outcome: EvaluationOutcome;
  catalogue_version: number;
  live_catalogue_version: number;
  decisions: ExplainedDecision[];
}

function isExplained(value: unknown): value is ExplainedDecision {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.course_key === 'string' &&
    typeof v.outcome === 'string' &&
    Array.isArray(v.evidence)
  );
}

/** Stored decisions are read back through a shape check, never a blind cast. */
export function evaluationResult(
  row: {
    id: string;
    course_key: string;
    course_version: number;
    catalogue_version: number;
    live_catalogue_version: number;
    outcome: string;
    decisions: unknown;
  },
  status: 'evaluated' | 'replayed',
): PrerequisiteEvaluationResult {
  return {
    status,
    decision_id: row.id,
    course_key: row.course_key,
    course_version: row.course_version,
    outcome: row.outcome as EvaluationOutcome,
    catalogue_version: row.catalogue_version,
    live_catalogue_version: row.live_catalogue_version,
    decisions: Array.isArray(row.decisions)
      ? row.decisions.filter(isExplained)
      : [],
  };
}

const CORRECTION: Record<EvaluationOutcome, string> = {
  met: 'none',
  waived: 'none',
  unmet: 'complete_the_prerequisite_or_request_a_waiver',
  appeal_required: 'file_an_appeal_for_unpublished_or_corrected_evidence',
  stale_catalogue: 're_read_the_catalogue_and_retry',
};

/** Worst outcome wins: stale, then appeal, then unmet; met only when every one is met or waived. */
export function overallOutcome(
  decisions: ExplainedDecision[],
): EvaluationOutcome {
  for (const worst of [
    'stale_catalogue',
    'appeal_required',
    'unmet',
  ] as const) {
    if (decisions.some((d) => d.outcome === worst)) return worst;
  }
  return decisions.length > 0 && decisions.every((d) => d.outcome === 'waived')
    ? 'waived'
    : 'met';
}

/**
 * Decides each prerequisite of the course version from the learner's latest immutable
 * achievement version of that course and any waiver granted under this rule version.
 * No grade list or unscoped code lookup decides: the evidence row states the result.
 */
export async function decidePrerequisites(
  tx: Prisma.TransactionClient,
  leaf: Leaf,
  studentId: string,
  rule: { prerequisites: string[]; version: number },
  catalogue: { client: number; live: number },
): Promise<ExplainedDecision[]> {
  if (rule.prerequisites.length === 0) return [];
  const [evidence, waivers] = await Promise.all([
    readAchievementEvidence(tx, leaf, studentId, rule.prerequisites),
    tx.tertiary_prerequisite_waivers.findMany({
      where: {
        ...leaf,
        student_id: studentId,
        course_key: { in: rule.prerequisites },
        rule_version: rule.version,
        withdrawn_at: null,
      },
      // Unique per (leaf, student, course_key, rule_version): one row per course key.
      take: rule.prerequisites.length,
    }),
  ]);
  return rule.prerequisites.map((courseKey) => {
    const latest = evidence.find((e) => e.course_key === courseKey);
    const waiver = waivers.find((w) => w.course_key === courseKey);
    const decision = evaluatePrerequisite({
      requiredCourseCode: courseKey,
      ruleVersion: rule.version,
      catalogueVersion: catalogue.client,
      liveCatalogueVersion: catalogue.live,
      achievements: latest
        ? [
            {
              courseCode: latest.course_key,
              achievementVersion: latest.achievement_version,
              grade: latest.grade_state as 'published' | 'unpublished',
              passed: latest.passed,
              transferEquivalency: latest.transfer_equivalency_id
                ? {
                    id: latest.transfer_equivalency_id,
                    corrected: latest.transfer_corrected,
                  }
                : undefined,
            },
          ]
        : [],
      waiver: waiver
        ? { ruleVersion: waiver.rule_version, approved: waiver.approved }
        : undefined,
    });
    return {
      course_key: courseKey,
      outcome: decision.outcome,
      ruleVersion: decision.ruleVersion,
      catalogueVersion: decision.catalogueVersion,
      evidence: decision.evidence,
      correction: CORRECTION[decision.outcome],
    };
  });
}
