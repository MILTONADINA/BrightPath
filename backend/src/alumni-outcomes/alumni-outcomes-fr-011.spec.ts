/**
 * FR-011 (BP-BLUEPRINT-0731-001): nonresponse is never converted into
 * unemployment; marketing claims need valid authorized aggregation with
 * methodology and period and no identifiable profile data.
 */
import { ErrorCode } from '../common/errors/error-codes';
import { assertNonresponseNotOutcome } from './alumni-employment-report.helper';
import { assertRegulatorSubmissionValid } from './alumni-regulator-schema.helper';
import {
  MarketingClaimInput,
  marketingClaimRejections,
  marketingClaimValid,
} from './alumni-marketing-claim.helper';

const VALID: MarketingClaimInput = {
  methodology_ref: 'METH-1',
  period_start: new Date('2025-01-01'),
  period_end: new Date('2025-12-31'),
  authorization_ref: 'AUTH-1',
  cohort_size: 200,
  denominator: 200,
  nonresponse_count: 80,
  nonresponse_treatment: 'SEPARATE',
  includes_profile_data: false,
  profile_allows_outcome_claims: true,
};

describe('FR-011 nonresponse is not unemployment; marketing claims are valid aggregates', () => {
  it('mapping nonresponse to unemployment is rejected', () => {
    expect(() =>
      assertNonresponseNotOutcome({ NONRESPONSE: 'UNEMPLOYED' }),
    ).toThrow(
      expect.objectContaining({
        code: ErrorCode.ALUMNI_OUTCOME_DENOMINATOR_REJECTED,
      }),
    );
    expect(() =>
      assertNonresponseNotOutcome({ NONRESPONSE: 'NONRESPONSE' }),
    ).not.toThrow();
    expect(() => assertNonresponseNotOutcome(undefined)).not.toThrow();
  });

  it('a regulator file that classifies nonresponse as unemployment is rejected first', () => {
    expect(() =>
      assertRegulatorSubmissionValid({
        regulator: 'NITA',
        schema_regulator: 'NITA',
        schema_version: '1',
        authority_ref: 'A',
        dataset_fields: ['x'],
        category_mapping: { nonresponse: 'UNEMPLOYED' },
      }),
    ).toThrow(
      expect.objectContaining({
        code: ErrorCode.ALUMNI_OUTCOME_DENOMINATOR_REJECTED,
      }),
    );
  });

  it('OWNER-OUTCOME-001: no outcome claim while the profile disallows it', () => {
    expect(
      marketingClaimRejections({
        ...VALID,
        profile_allows_outcome_claims: false,
      }),
    ).toEqual(['OWNER_OUTCOME_001_NO_OUTCOME_CLAIM']);
  });

  it('"90% employed" without methodology, period or valid aggregation is refused', () => {
    const reasons = marketingClaimRejections({
      cohort_size: 5,
      nonresponse_treatment: 'AS_UNEMPLOYED',
      includes_profile_data: true,
      profile_allows_outcome_claims: true,
    });
    expect(reasons).toEqual(
      expect.arrayContaining([
        'METHODOLOGY_MISSING',
        'PERIOD_MISSING',
        'AUTHORIZATION_MISSING',
        'INSUFFICIENT_AGGREGATION',
        'NONRESPONSE_NOT_SEPARATE',
        'IDENTIFIABLE_PROFILE_DATA',
      ]),
    );
  });

  it('a denominator smaller than the cohort (nonrespondents dropped) is refused', () => {
    expect(marketingClaimRejections({ ...VALID, denominator: 120 })).toEqual([
      'DENOMINATOR_MISSING',
    ]);
    expect(marketingClaimValid(VALID)).toBe(true);
  });
});
