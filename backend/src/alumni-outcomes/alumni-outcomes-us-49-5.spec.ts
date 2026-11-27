/**
 * US-49.5 / BP-BLUEPRINT-0731-AC-001: NITA-formatted outcomes for another
 * regulator and nonresponse classified as unemployment are rejected;
 * marketing needs methodology, period and valid aggregation.
 */
import { ErrorCode } from '../common/errors/error-codes';
import { assertRegulatorSubmissionValid } from './alumni-regulator-schema.helper';
import { marketingClaimValid } from './alumni-marketing-claim.helper';

describe('US-49.5 regulator schemas and nonresponse', () => {
  it('a NITA-shaped dataset for another regulator is rejected', () => {
    expect(() =>
      assertRegulatorSubmissionValid({
        regulator: 'TVETA',
        schema_regulator: 'NITA',
        schema_version: '1',
        authority_ref: 'A',
        dataset_fields: ['employed_count'],
      }),
    ).toThrow(
      expect.objectContaining({
        code: ErrorCode.ALUMNI_REGULATOR_SCHEMA_MISMATCH,
      }),
    );
  });

  it('nonresponse as unemployment is rejected', () => {
    expect(() =>
      assertRegulatorSubmissionValid({
        regulator: 'NITA',
        schema_regulator: 'NITA',
        schema_version: '1',
        authority_ref: 'A',
        dataset_fields: ['employed_count'],
        category_mapping: { NONRESPONSE: 'UNEMPLOYED' },
      }),
    ).toThrow(
      expect.objectContaining({
        code: ErrorCode.ALUMNI_OUTCOME_DENOMINATOR_REJECTED,
      }),
    );
  });

  it('a marketing claim without methodology and period is invalid', () => {
    expect(marketingClaimValid({ cohort_size: 500, denominator: 500 })).toBe(
      false,
    );
  });
});
