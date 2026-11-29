import type { Prisma } from '@prisma/client';

/**
 * INV-TRUTH-021 / INV-TRUTH-040: the pass threshold of an assessment is the
 * assessment's own `passing_marks` (absolute marks, Decimal(5,2)). A missing
 * threshold is reported as "not configured" and NO pass/fail statistic is
 * produced; a private 50% default is never invented.
 *
 * The school-level grading-policy pass mark named by the CTO decision has no
 * published source on this tree (institution_policy_versions.grading_policy
 * carries only `grading_scheme_ref`; grading_systems.passing_score has no
 * reader or writer), so the assessment value is the only authority here.
 */
export type PassThreshold =
  { configured: true; marks: number } | { configured: false };

export function resolvePassThreshold(
  passingMarks: Prisma.Decimal | number | string | null | undefined,
): PassThreshold {
  if (passingMarks === null || passingMarks === undefined) {
    return { configured: false };
  }
  const marks =
    typeof passingMarks === 'object'
      ? passingMarks.toNumber()
      : Number(passingMarks);
  if (!Number.isFinite(marks) || marks < 0) return { configured: false };
  return { configured: true, marks };
}

export const NOT_CONFIGURED_PASS_STATISTICS = {
  passed: null,
  failed: null,
  passRate: null,
  failRate: null,
  passThreshold: null,
  passThresholdConfigured: false,
} as const;
