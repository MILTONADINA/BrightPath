/**
 * FR-010 (BP-BLUEPRINT-0731-001): a regulator submission uses that
 * regulator's current minimum dataset, schema and exact authority and keeps
 * correction receipts; a schema built for one regulator is never reused for
 * another; schemas are versioned.
 */
import { ErrorCode } from '../common/errors/error-codes';
import {
  APPROVED_REGULATOR_SCHEMAS,
  regulatorRejections,
  RegulatorSchema,
} from './alumni-regulator-schema.helper';
import { AlumniRegulatorSubmissionsService } from './alumni-regulator-submissions.service';
import { CTX } from './alumni-outcomes.spec-helper';

const SCHEMA: RegulatorSchema = {
  regulator: 'REG-A',
  version: '2',
  current: true,
  minimum_dataset: ['cohort_year', 'employed_count', 'nonresponse_count'],
  authority_ref: 'AUTH-A',
};
const INPUT = {
  regulator: 'REG-A',
  schema_regulator: 'REG-A',
  schema_version: '2',
  authority_ref: 'AUTH-A',
  dataset_fields: ['cohort_year', 'employed_count'],
};

describe('FR-010 versioned per-regulator schemas', () => {
  it('no regulator schema is approved yet (NITA is only a candidate)', () => {
    expect(APPROVED_REGULATOR_SCHEMAS).toEqual([]);
    expect(
      regulatorRejections({
        ...INPUT,
        regulator: 'NITA',
        schema_regulator: 'NITA',
      }),
    ).toEqual(['SCHEMA_NOT_APPROVED']);
  });

  it('a NITA-shaped dataset sent to another regulator is rejected', () => {
    expect(
      regulatorRejections({ ...INPUT, schema_regulator: 'NITA' }, [SCHEMA]),
    ).toContain('SCHEMA_REGULATOR_MISMATCH');
  });

  it('a non-current version, wrong authority or extra field is rejected', () => {
    expect(regulatorRejections(INPUT, [{ ...SCHEMA, current: false }])).toEqual(
      ['SCHEMA_VERSION_NOT_CURRENT'],
    );
    expect(
      regulatorRejections({ ...INPUT, authority_ref: 'X' }, [SCHEMA]),
    ).toEqual(['AUTHORITY_MISMATCH']);
    expect(
      regulatorRejections({ ...INPUT, dataset_fields: ['salary'] }, [SCHEMA]),
    ).toEqual(['FIELDS_OUTSIDE_MINIMUM_DATASET']);
    expect(regulatorRejections(INPUT, [SCHEMA])).toEqual([]);
  });

  it('the service refuses before any write while no schema is approved', async () => {
    const prisma = {
      alumni_regulator_submissions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      alumni_outcome_cohorts: { findFirst: jest.fn() },
      $transaction: jest.fn(),
    };
    const service = new AlumniRegulatorSubmissionsService(prisma as never);
    await expect(
      service.submit(CTX, {
        organization_id: 'o-1',
        intent_id: 'i-1',
        cohort_id: 'c-1',
        ...INPUT,
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.ALUMNI_REGULATOR_SCHEMA_MISMATCH,
    });
    expect(prisma.alumni_outcome_cohorts.findFirst).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('a correction appends a retained receipt and never edits the submission', async () => {
    const tx = {
      alumni_regulator_correction_receipts: {
        create: jest
          .fn()
          .mockResolvedValue({
            id: 'r-1',
            submission_id: 's-1',
            receipt_ref: 'RCPT',
          }),
      },
      alumni_regulator_submissions: {
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      audit_logs: { create: jest.fn() },
    };
    const prisma = {
      alumni_regulator_correction_receipts: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      alumni_regulator_submissions: {
        findFirst: jest.fn().mockResolvedValue({ id: 's-1' }),
      },
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const service = new AlumniRegulatorSubmissionsService(prisma as never);
    const res = await service.correct(CTX, 's-1', {
      organization_id: 'o-1',
      intent_id: 'i-2',
      reason_code: 'DATA_ERROR',
      receipt_ref: 'RCPT',
      correction_digest: 'a'.repeat(64),
    });
    expect(res).toEqual({
      id: 'r-1',
      submission_id: 's-1',
      receipt_ref: 'RCPT',
    });
    expect(tx.alumni_regulator_submissions.update).not.toHaveBeenCalled();
    expect(tx.alumni_regulator_submissions.updateMany).not.toHaveBeenCalled();
    expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'alumni.regulator.corrected',
    );
  });
});
