import { Injectable } from '@nestjs/common';
import type { AlumniOutcomesContext } from './alumni-outcomes-scope.helper';

/**
 * Subject grants (spec "Data Ownership & Isolation"): employment, industry,
 * salary and location enter a projection only when the alumnus granted that
 * field for that purpose (Feature 50). A withdrawn grant removes the person
 * from every future projection.
 *
 * Feature 50's grant store does not exist on this branch, so the default
 * reader answers "no grants" for every field: nothing is used without a
 * grant. It never infers a grant from `is_contactable`, a directory flag or
 * a chapter setting.
 */
export type AlumniOutcomeField =
  | 'EMPLOYMENT'
  | 'INDUSTRY'
  | 'SALARY'
  | 'LOCATION_COUNTRY'
  | 'LOCATION_REGION';

export type AlumniOutcomePurpose =
  | 'RESEARCH'
  | 'REGULATORY'
  | 'MARKETING'
  | 'ADMINISTRATIVE'
  | 'CHAPTER';

export interface AlumniOutcomeGrantReader {
  /** Alumni ids (subset of `alumniIds`) holding a live grant for field+purpose. */
  grantedAlumni(
    ctx: AlumniOutcomesContext,
    field: AlumniOutcomeField,
    purpose: AlumniOutcomePurpose,
    alumniIds: readonly string[],
  ): Promise<Set<string>>;
}

export const ALUMNI_OUTCOME_GRANT_READER = Symbol('ALUMNI_OUTCOME_GRANT_READER');

@Injectable()
export class NoAlumniOutcomeGrantsReader implements AlumniOutcomeGrantReader {
  async grantedAlumni(): Promise<Set<string>> {
    return new Set<string>();
  }
}
