import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  CountCell,
  DisclosedCell,
  suppressPartition,
  totalDisclosable,
} from './alumni-outcome-suppression.helper';

/**
 * FR-003 / FR-004 / FR-011 / US-49.2. The report is built from a frozen
 * cohort whose row_count IS the approved denominator. Nonrespondents and
 * members whose field grant is absent stay inside that denominator and are
 * reported as their own categories. No category is ever derived from
 * silence: there is no UNEMPLOYED bucket fed by nonresponse.
 */
export interface FrozenCohort {
  id: string;
  purpose: 'RESEARCH' | 'REGULATORY';
  period_start: Date;
  period_end: Date;
  provenance_ref: string;
  selection_bias_note: string;
  row_count: number;
  member_digest: string;
}

export interface EmploymentObservation {
  /** Members whose employment field+purpose grant exists (Feature 50). */
  employmentGranted: number;
  /** Granted members with a current employment record. */
  employed: number;
  /** Industry counts, only from members with the separate industry grant. */
  industries: CountCell[];
}

export type SalaryState = 'NOT_MEASURED';

export interface EmploymentReport {
  cohort: {
    id: string;
    purpose: string;
    period_start: Date;
    period_end: Date;
    provenance_ref: string;
    selection_bias_note: string;
    member_digest: string;
  };
  denominator: number | null;
  coverage: 'PARTIAL' | 'COMPLETE_POPULATION' | 'SUPPRESSED';
  categories: DisclosedCell[];
  industries: DisclosedCell[];
  salary: { state: SalaryState; reason: string };
  nonresponse_is_unemployment: false;
}

export const EMPLOYMENT_CATEGORIES = [
  'EMPLOYED',
  'NONRESPONSE',
  'GRANT_ABSENT',
] as const;

/**
 * Salary is not collected under any lawful, minimized purpose today
 * (alumni_employment has no salary field and no salary grant exists), so a
 * salary figure is NOT_MEASURED and never synthesised (FR-004).
 */
const SALARY_NOT_MEASURED = {
  state: 'NOT_MEASURED' as const,
  reason: 'NO_APPROVED_SALARY_COLLECTION',
};

export function buildEmploymentReport(
  cohort: FrozenCohort,
  observation: EmploymentObservation,
  options: { claimCompletePopulation?: boolean; threshold?: number | null },
): EmploymentReport {
  if (
    observation.employed < 0 ||
    observation.employmentGranted < observation.employed ||
    observation.employmentGranted > cohort.row_count
  ) {
    // A numerator larger than its denominator is a fabricated denominator.
    throw new DomainException(
      ErrorCode.ALUMNI_OUTCOME_DENOMINATOR_REJECTED,
      'The observation does not fit the approved denominator.',
    );
  }
  const nonresponse = observation.employmentGranted - observation.employed;
  const grantAbsent = cohort.row_count - observation.employmentGranted;
  const complete = nonresponse === 0 && grantAbsent === 0;
  if (options.claimCompletePopulation && !complete) {
    throw new DomainException(
      ErrorCode.ALUMNI_OUTCOME_DENOMINATOR_REJECTED,
      'A complete-population claim needs every member observed.',
      {
        nonresponse_present: nonresponse > 0,
        grant_absent_present: grantAbsent > 0,
      },
    );
  }
  const header = {
    id: cohort.id,
    purpose: cohort.purpose,
    period_start: cohort.period_start,
    period_end: cohort.period_end,
    provenance_ref: cohort.provenance_ref,
    selection_bias_note: cohort.selection_bias_note,
    member_digest: cohort.member_digest,
  };
  if (!totalDisclosable(cohort.row_count, options.threshold)) {
    return {
      cohort: header,
      denominator: null,
      coverage: 'SUPPRESSED',
      categories: [],
      industries: [],
      salary: SALARY_NOT_MEASURED,
      nonresponse_is_unemployment: false,
    };
  }
  const categories = suppressPartition(
    [
      { key: 'EMPLOYED', count: observation.employed },
      { key: 'NONRESPONSE', count: nonresponse },
      { key: 'GRANT_ABSENT', count: grantAbsent },
    ],
    options.threshold,
  );
  const industryTotal = observation.industries.reduce((s, c) => s + c.count, 0);
  const industries = totalDisclosable(industryTotal, options.threshold)
    ? suppressPartition(observation.industries, options.threshold)
    : [];
  return {
    cohort: header,
    denominator: cohort.row_count,
    coverage: complete ? 'COMPLETE_POPULATION' : 'PARTIAL',
    categories,
    industries,
    salary: SALARY_NOT_MEASURED,
    nonresponse_is_unemployment: false,
  };
}

/**
 * FR-011 / FR-010: any mapping that turns nonresponse into an outcome is
 * rejected, whatever the target (regulator file, marketing claim, report).
 */
export function assertNonresponseNotOutcome(
  mapping: Readonly<Record<string, string>> | undefined,
): void {
  const target = mapping?.NONRESPONSE ?? mapping?.nonresponse;
  if (target !== undefined && target !== 'NONRESPONSE') {
    throw new DomainException(
      ErrorCode.ALUMNI_OUTCOME_DENOMINATOR_REJECTED,
      'Nonresponse is never converted into an outcome.',
      { mapped_to: target === 'UNEMPLOYED' ? 'UNEMPLOYED' : 'OTHER' },
    );
  }
}
