import type { PageConsistency } from '../common/page-consistency.helper';

/**
 * Feature 37 FR-011 (BP-REPORT-VIEW-001): every report view carries exactly
 * one consistency label plus the flags that qualify it, and only an unflagged
 * SNAPSHOT may call itself a complete exact cohort.
 */
export type ReportConsistencyLabel =
  | 'EMPTY'
  | 'LIVE'
  | 'SNAPSHOT'
  | 'CAPPED'
  | 'SOURCE_CHANGED'
  | 'SCOPE_CHANGED'
  | 'TIMED_OUT'
  | 'ESTIMATE';

export interface ReportRunFacts {
  consistency: PageConsistency;
  rowCount: number;
  /** Rows the authorized cohort holds beyond the cap (null = unknown). */
  cappedAt: number | null;
  /** The source changed between the projection's start and end. */
  sourceChanged: boolean;
  /** Filter or authorized scope changed since the cursor/snapshot was made. */
  scopeChanged: boolean;
  timedOut: boolean;
  estimated: boolean;
  asOf: Date;
}

export interface ReportConsistency {
  /** Primary label, in precedence order of severity. */
  label: ReportConsistencyLabel;
  /** Every label that applies (a capped live report is LIVE and CAPPED). */
  labels: ReportConsistencyLabel[];
  complete_exact_cohort: boolean;
  as_of: string;
  /** Neutral text for the consistency chip; never a count of hidden rows. */
  statement: string;
}

const STATEMENTS: Record<ReportConsistencyLabel, string> = {
  EMPTY: 'No authorized records match',
  LIVE: 'Live view - not a frozen cohort',
  SNAPSHOT: 'Snapshot',
  CAPPED: 'First rows of a larger cohort - not complete',
  SOURCE_CHANGED:
    'Source changed while this report was produced - not complete',
  SCOPE_CHANGED: 'Filters or your access changed - run the report again',
  TIMED_OUT: 'Timed out - partial result, not complete',
  ESTIMATE: 'Estimate - not an exact count',
};

const PRECEDENCE: ReportConsistencyLabel[] = [
  'SCOPE_CHANGED',
  'TIMED_OUT',
  'SOURCE_CHANGED',
  'ESTIMATE',
  'CAPPED',
  'EMPTY',
  'SNAPSHOT',
  'LIVE',
];

export function labelReport(facts: ReportRunFacts): ReportConsistency {
  const labels = new Set<ReportConsistencyLabel>();
  labels.add(facts.consistency === 'SNAPSHOT' ? 'SNAPSHOT' : 'LIVE');
  if (facts.rowCount === 0 && !facts.timedOut && !facts.scopeChanged) {
    labels.add('EMPTY');
  }
  if (facts.cappedAt !== null) labels.add('CAPPED');
  if (facts.sourceChanged) labels.add('SOURCE_CHANGED');
  if (facts.scopeChanged) labels.add('SCOPE_CHANGED');
  if (facts.timedOut) labels.add('TIMED_OUT');
  if (facts.estimated) labels.add('ESTIMATE');
  const ordered = PRECEDENCE.filter((l) => labels.has(l));
  const label = ordered[0];
  const qualified = ordered.some((l) =>
    [
      'CAPPED',
      'SOURCE_CHANGED',
      'SCOPE_CHANGED',
      'TIMED_OUT',
      'ESTIMATE',
    ].includes(l),
  );
  const asOf = facts.asOf.toISOString();
  return {
    label,
    labels: ordered,
    complete_exact_cohort: labels.has('SNAPSHOT') && !qualified,
    as_of: asOf,
    statement: label === 'SNAPSHOT' ? `Snapshot of ${asOf}` : STATEMENTS[label],
  };
}

/**
 * A scope or timeout state withholds rows: the view must not show a partial
 * page that a reader could mistake for the cohort.
 */
export function withholdsRows(consistency: ReportConsistency): boolean {
  return consistency.labels.includes('SCOPE_CHANGED');
}
