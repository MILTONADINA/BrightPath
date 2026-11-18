/** FR-020 report kinds. Sitting attendance and grading versions read this feature's own records. */
export const REPORT_KINDS = [
  'registration',
  'venue-utilisation',
  'sitting-attendance',
  'grading-version',
] as const;

export type ReportKind = (typeof REPORT_KINDS)[number];

export interface SuppressibleCell {
  value: number | null;
  suppressed: boolean;
}

/**
 * Small-cohort suppression. A count below the versioned minimum cohort is
 * withheld (value null, suppressed true), so the cell cannot be recovered by
 * subtraction in the same report.
 */
export function suppressCell(
  count: number,
  minCohortSize: number,
): SuppressibleCell {
  if (count < minCohortSize) return { value: null, suppressed: true };
  return { value: count, suppressed: false };
}

export interface ReportEnvelopeInput {
  reportKind: ReportKind;
  tenantId: string;
  policyVersion: number;
  minCohortSize: number;
  sourceWatermark: Date | null;
  denominator: number;
  complete: boolean;
  rows: unknown[];
}

/**
 * Every report carries exact scope, source version, denominator and
 * completeness. A result that does not hold every source row is reported as
 * page_only, never as a complete report.
 */
export function reportEnvelope(input: ReportEnvelopeInput) {
  return {
    report_kind: input.reportKind,
    scope: { tenant_id: input.tenantId, level: 'tenant' as const },
    source_version: {
      watermark: input.sourceWatermark
        ? input.sourceWatermark.toISOString()
        : null,
      suppression_policy_version: input.policyVersion,
    },
    denominator: input.denominator,
    completeness: input.complete
      ? ('complete' as const)
      : ('page_only' as const),
    suppression: { min_cohort_size: input.minCohortSize },
    rows: input.rows,
  };
}
