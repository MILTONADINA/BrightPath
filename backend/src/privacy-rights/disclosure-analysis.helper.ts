/**
 * Feature 83 D2 - "anonymized" is earned by disclosure analysis (pure).
 *
 * FR-009, US-83.6 (BP-BLUEPRINT-0434-DISCLOSURE-001).
 *
 * A projection may carry the "anonymized" label only under an approved,
 * independently reviewed re-identification analysis that covers its cohort,
 * fields, joins, repeated-query bound and recipient context. Small cells are
 * suppressed consistently (primary plus complementary suppression) and the
 * published denominators are exact.
 */

export interface DisclosureAnalysis {
  readonly projectionId: string;
  readonly version: number;
  readonly cohortRef: string;
  readonly fields: readonly string[];
  readonly joins: readonly string[];
  readonly recipientContext: string;
  /** Maximum overlapping queries per recipient within the analysed window. */
  readonly repeatedQueryBound: number;
  readonly minimumCohort: number;
  readonly authorRef: string;
  readonly reviewerRef: string | null;
  readonly outcome: 'APPROVED' | 'REJECTED' | 'PENDING';
}

export interface ProjectionRequest {
  readonly projectionId: string;
  readonly cohortRef: string;
  readonly fields: readonly string[];
  readonly joins: readonly string[];
  readonly recipientContext: string;
  /** Overlapping queries this recipient already ran on the cohort. */
  readonly priorOverlappingQueries: number;
}

export type AnonymizationVerdict =
  | { readonly label: 'ANONYMIZED'; readonly minimumCohort: number }
  | {
      readonly label: 'RESTRICTED';
      readonly code:
        | 'DISCLOSURE.ANALYSIS.MISSING'
        | 'DISCLOSURE.ANALYSIS.NOT_INDEPENDENT'
        | 'DISCLOSURE.ANALYSIS.NOT_APPROVED'
        | 'DISCLOSURE.SCOPE.NOT_ANALYSED'
        | 'DISCLOSURE.QUERY_BOUND.EXCEEDED';
    };

/** FR-009: without the analysis the label (and disclosure) is blocked. */
export function anonymizationAllowed(
  analysis: DisclosureAnalysis | null,
  request: ProjectionRequest,
): AnonymizationVerdict {
  if (!analysis || analysis.projectionId !== request.projectionId) {
    return { label: 'RESTRICTED', code: 'DISCLOSURE.ANALYSIS.MISSING' };
  }
  if (!analysis.reviewerRef || analysis.reviewerRef === analysis.authorRef) {
    return { label: 'RESTRICTED', code: 'DISCLOSURE.ANALYSIS.NOT_INDEPENDENT' };
  }
  if (analysis.outcome !== 'APPROVED' || analysis.minimumCohort < 2) {
    return { label: 'RESTRICTED', code: 'DISCLOSURE.ANALYSIS.NOT_APPROVED' };
  }
  const covered =
    analysis.cohortRef === request.cohortRef &&
    analysis.recipientContext === request.recipientContext &&
    request.fields.every((f) => analysis.fields.includes(f)) &&
    request.joins.every((j) => analysis.joins.includes(j));
  if (!covered) {
    return { label: 'RESTRICTED', code: 'DISCLOSURE.SCOPE.NOT_ANALYSED' };
  }
  if (request.priorOverlappingQueries >= analysis.repeatedQueryBound) {
    return { label: 'RESTRICTED', code: 'DISCLOSURE.QUERY_BOUND.EXCEEDED' };
  }
  return { label: 'ANONYMIZED', minimumCohort: analysis.minimumCohort };
}

export interface CohortCell {
  readonly key: string;
  readonly count: number;
}

export interface SuppressedCell {
  readonly key: string;
  /** null when suppressed. */
  readonly count: number | null;
  readonly suppressed: boolean;
}

/**
 * Primary suppression of cells below `minimumCohort` (including zero-free
 * small counts), then complementary suppression so a single hidden cell can
 * never be recovered as total minus the visible cells. The denominator stays
 * exact; it is published only when at least `minimumCohort`.
 */
export function suppressSmallCohorts(
  cells: readonly CohortCell[],
  minimumCohort: number,
): { readonly cells: SuppressedCell[]; readonly denominator: number | null } {
  const total = cells.reduce((s, c) => s + c.count, 0);
  const hidden = new Set(
    cells
      .filter((c) => c.count > 0 && c.count < minimumCohort)
      .map((c) => c.key),
  );
  if (hidden.size === 1 && total >= minimumCohort) {
    const next = cells
      .filter((c) => !hidden.has(c.key) && c.count > 0)
      .sort((a, b) => a.count - b.count || a.key.localeCompare(b.key))[0];
    if (next) hidden.add(next.key);
  }
  return {
    cells: cells.map((c) =>
      hidden.has(c.key)
        ? { key: c.key, count: null, suppressed: true }
        : { key: c.key, count: c.count, suppressed: false },
    ),
    denominator: total >= minimumCohort ? total : null,
  };
}

/**
 * US-83.6: adjacent-cohort differencing. A cohort that differs from one the
 * recipient already received by fewer than `minimumCohort` members would let
 * the difference identify a learner, so it is denied.
 */
export function differencingDenied(
  previous: readonly ReadonlySet<string>[],
  current: ReadonlySet<string>,
  minimumCohort: number,
): boolean {
  for (const prior of previous) {
    let diff = 0;
    for (const m of current) if (!prior.has(m)) diff++;
    for (const m of prior) if (!current.has(m)) diff++;
    if (diff > 0 && diff < minimumCohort) return true;
  }
  return false;
}
