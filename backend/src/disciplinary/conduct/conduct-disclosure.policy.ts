import { ConductGateError } from './conduct-errors';

/**
 * FR-021 (BP-BLUEPRINT-0734-001 .. 0748-001): conduct data is high-sensitivity
 * child data. Every read discloses only the granted partitions, exports never
 * include it, and a dangerousness label built from conduct data is refused.
 */

export const CONDUCT_PARTITIONS = [
  'allegation',
  'witness',
  'protected_evidence',
  'safeguarding',
  'appeal',
  'outcome',
] as const;

export type ConductPartition = (typeof CONDUCT_PARTITIONS)[number];

/** Full conduct facts for one allegation. Never returned unfiltered. */
export interface ConductRecordFacts {
  allegationId: string;
  studentId: string;
  learnerStatus: string;
  narrative: string;
  reporterUserId: string;
  witnessNames: readonly string[];
  evidenceIds: readonly string[];
  safeguardingNote?: string | null;
  outcomeSummary?: string | null;
  appealSummary?: string | null;
}

/** The minimum view a reader may see. Ungranted keys are absent, not null. */
export type ConductReadView = Partial<
  Pick<
    ConductRecordFacts,
    | 'allegationId'
    | 'learnerStatus'
    | 'narrative'
    | 'reporterUserId'
    | 'witnessNames'
    | 'evidenceIds'
    | 'safeguardingNote'
    | 'outcomeSummary'
    | 'appealSummary'
  >
>;

const PARTITION_FIELDS: Record<
  ConductPartition,
  readonly (keyof ConductReadView)[]
> = {
  allegation: ['narrative', 'reporterUserId'],
  witness: ['witnessNames'],
  protected_evidence: ['evidenceIds'],
  safeguarding: ['safeguardingNote'],
  appeal: ['appealSummary'],
  outcome: ['outcomeSummary'],
};

/** Project a record to the granted partitions only (FR-021 minimum disclosure). */
export function projectConductForReader(
  record: ConductRecordFacts,
  grantedPartitions: readonly ConductPartition[],
): ConductReadView {
  const granted = new Set<ConductPartition>(grantedPartitions);
  const view: ConductReadView = {
    allegationId: record.allegationId,
    learnerStatus: record.learnerStatus,
  };
  for (const partition of CONDUCT_PARTITIONS) {
    if (!granted.has(partition)) continue;
    for (const field of PARTITION_FIELDS[partition]) {
      Object.assign(view, {
        [field]: record[field as keyof ConductRecordFacts],
      });
    }
  }
  return view;
}

/** Conduct data never enters an export or analytics feed by default. */
export function projectConductForExport(_record: ConductRecordFacts): never {
  throw new ConductGateError(
    'EXPORT_DENIED',
    'Conduct data is excluded from exports and analytics feeds',
  );
}

/** Domains that may not be combined into a dangerousness label. */
export type LabelSourceDomain =
  'conduct' | 'counseling' | 'health' | 'transport';

/**
 * Refuse any dangerousness label whose inputs include conduct data. Conduct,
 * counseling, health and transport records never become a dangerousness label
 * or an automatic referral (BP-SAFEGUARDING-DOMAIN-BOUNDARY-001).
 */
export function assertNoDangerousnessLabel(
  sources: readonly LabelSourceDomain[],
): void {
  if (sources.includes('conduct')) {
    throw new ConductGateError(
      'DANGEROUSNESS_LABEL_DENIED',
      'Conduct data cannot feed a dangerousness label',
    );
  }
}
