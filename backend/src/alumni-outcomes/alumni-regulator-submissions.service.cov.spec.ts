import { ConflictException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { requestDigest } from './alumni-outcomes-intent.helper';
import { assertRegulatorSubmissionValid } from './alumni-regulator-schema.helper';
import { AlumniRegulatorSubmissionsService } from './alumni-regulator-submissions.service';
import { CTX } from './alumni-outcomes.spec-helper';

jest.mock('./alumni-regulator-schema.helper', () => ({
  assertRegulatorSubmissionValid: jest.fn(),
}));

const INPUT = {
  regulator: 'REG-A',
  schema_regulator: 'REG-A',
  schema_version: '2',
  authority_ref: 'AUTH-A',
  cohort_id: 'c-1',
  dataset_fields: ['b', 'a'],
};
const DTO = { organization_id: 'o-1', intent_id: 'i-1', ...INPUT } as never;
const digestOf = () => {
  const {
    organization_id: _o,
    intent_id: _i,
    ...input
  } = DTO as Record<string, unknown>;
  return requestDigest(input);
};
const SUB = {
  id: 's-1',
  regulator: 'REG-A',
  schema_version: '2',
  dataset_digest: 'd',
  state: 'PREPARED',
};
const SCOPE = { tenant_id: CTX.tenantId, organization_id: CTX.organizationId };
const unique = () => Object.assign(new Error('dup'), { code: 'P2002' });

function make() {
  const tx = {
    alumni_regulator_submissions: {
      create: jest.fn().mockResolvedValue({ ...SUB, request_digest: 'x' }),
    },
    alumni_regulator_correction_receipts: { create: jest.fn() },
    audit_logs: { create: jest.fn() },
  };
  const prisma = {
    alumni_regulator_submissions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    alumni_regulator_correction_receipts: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    alumni_outcome_cohorts: {
      findFirst: jest.fn().mockResolvedValue({ member_digest: 'm' }),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return {
    tx,
    prisma,
    svc: new AlumniRegulatorSubmissionsService(prisma as never),
  };
}

describe('AlumniRegulatorSubmissionsService.submit', () => {
  beforeEach(() => (assertRegulatorSubmissionValid as jest.Mock).mockReset());

  it('replays a faithful prior intent without validating', async () => {
    const { prisma, svc } = make();
    prisma.alumni_regulator_submissions.findFirst.mockResolvedValue({
      ...SUB,
      request_digest: digestOf(),
    });
    await expect(svc.submit(CTX, DTO)).resolves.toEqual(SUB);
    expect(
      prisma.alumni_regulator_submissions.findFirst.mock.calls[0][0].where,
    ).toEqual({
      ...SCOPE,
      intent_id: 'i-1',
    });
    expect(assertRegulatorSubmissionValid).not.toHaveBeenCalled();
  });

  it('rejects intent reuse with a different request', async () => {
    const { prisma, svc } = make();
    prisma.alumni_regulator_submissions.findFirst.mockResolvedValue({
      ...SUB,
      request_digest: 'other',
    });
    await expect(svc.submit(CTX, DTO)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rethrows a validation failure after recording a signal', async () => {
    const { prisma, svc } = make();
    (assertRegulatorSubmissionValid as jest.Mock).mockImplementation(() => {
      throw new Error('invalid');
    });
    await expect(svc.submit(CTX, DTO)).rejects.toThrow('invalid');
    expect(prisma.alumni_outcome_cohorts.findFirst).not.toHaveBeenCalled();
  });

  it('hides a cohort that is not a regulatory cohort of this leaf', async () => {
    const { prisma, svc } = make();
    prisma.alumni_outcome_cohorts.findFirst.mockResolvedValue(null);
    await expect(svc.submit(CTX, DTO)).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
    expect(
      prisma.alumni_outcome_cohorts.findFirst.mock.calls[0][0].where,
    ).toEqual({
      ...SCOPE,
      id: 'c-1',
      purpose: 'REGULATORY',
    });
  });

  it('returns the existing record for a duplicate dataset digest', async () => {
    const { prisma, svc } = make();
    prisma.alumni_regulator_submissions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...SUB, id: 'dup', request_digest: 'x' });
    await expect(svc.submit(CTX, DTO)).resolves.toMatchObject({ id: 'dup' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    const where =
      prisma.alumni_regulator_submissions.findFirst.mock.calls[1][0].where;
    expect(where).toMatchObject({
      ...SCOPE,
      regulator: 'REG-A',
      schema_version: '2',
    });
  });

  it('creates a PREPARED submission with an audit row, scoped and attributed', async () => {
    const { prisma, tx, svc } = make();
    await expect(svc.submit(CTX, DTO)).resolves.toEqual(SUB);
    const data = tx.alumni_regulator_submissions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      ...SCOPE,
      state: 'PREPARED',
      intent_id: 'i-1',
      submitted_by: CTX.actorId,
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'alumni.regulator.submitted',
    );
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('on a unique race returns the winner of the same intent', async () => {
    const { prisma, tx, svc } = make();
    tx.alumni_regulator_submissions.create.mockRejectedValue(unique());
    prisma.alumni_regulator_submissions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...SUB, request_digest: digestOf() });
    await expect(svc.submit(CTX, DTO)).resolves.toEqual(SUB);
  });

  it('on a unique race with a different request body conflicts', async () => {
    const { prisma, tx, svc } = make();
    tx.alumni_regulator_submissions.create.mockRejectedValue(unique());
    prisma.alumni_regulator_submissions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...SUB, request_digest: 'zzz' });
    await expect(svc.submit(CTX, DTO)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rethrows a unique violation when no raced row exists, and other errors as-is', async () => {
    const { tx, svc } = make();
    const e = unique();
    tx.alumni_regulator_submissions.create.mockRejectedValue(e);
    await expect(svc.submit(CTX, DTO)).rejects.toBe(e);
    tx.alumni_regulator_submissions.create.mockRejectedValue(
      new Error('db down'),
    );
    await expect(svc.submit(CTX, DTO)).rejects.toThrow('db down');
  });
});

describe('AlumniRegulatorSubmissionsService.correct', () => {
  const CDTO = {
    organization_id: 'o-1',
    intent_id: 'i-2',
    reason_code: 'DATA_ERROR',
    receipt_ref: 'RCPT',
    correction_digest: 'a'.repeat(64),
  } as never;
  const cdigest = () => {
    const {
      organization_id: _o,
      intent_id: _i,
      ...input
    } = CDTO as Record<string, unknown>;
    return requestDigest({ submissionId: 's-1', ...input });
  };
  const RCPT = { id: 'r-1', submission_id: 's-1', receipt_ref: 'RCPT' };

  it('replays a faithful receipt and rejects a different body for the intent', async () => {
    const { prisma, svc } = make();
    prisma.alumni_regulator_correction_receipts.findFirst.mockResolvedValue({
      ...RCPT,
      request_digest: cdigest(),
    });
    await expect(svc.correct(CTX, 's-1', CDTO)).resolves.toEqual(RCPT);
    prisma.alumni_regulator_correction_receipts.findFirst.mockResolvedValue({
      ...RCPT,
      request_digest: 'x',
    });
    await expect(svc.correct(CTX, 's-1', CDTO)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('appends a scoped receipt and audits the correction', async () => {
    const { prisma, tx, svc } = make();
    prisma.alumni_regulator_submissions.findFirst.mockResolvedValue({
      id: 's-1',
    });
    tx.alumni_regulator_correction_receipts.create.mockResolvedValue(RCPT);
    await expect(svc.correct(CTX, 's-1', CDTO)).resolves.toEqual(RCPT);
    expect(
      tx.alumni_regulator_correction_receipts.create.mock.calls[0][0].data,
    ).toMatchObject({
      ...SCOPE,
      submission_id: 's-1',
      created_by: CTX.actorId,
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'alumni.regulator.corrected',
    );
  });

  it('hides a submission outside the leaf scope', async () => {
    const { prisma, svc } = make();
    await expect(svc.correct(CTX, 's-1', CDTO)).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
    expect(
      prisma.alumni_regulator_submissions.findFirst.mock.calls[0][0].where,
    ).toEqual({ ...SCOPE, id: 's-1' });
  });

  it('resolves a unique race to the stored receipt, conflicts on a body mismatch, rethrows otherwise', async () => {
    const { prisma, tx, svc } = make();
    prisma.alumni_regulator_submissions.findFirst.mockResolvedValue({
      id: 's-1',
    });
    tx.alumni_regulator_correction_receipts.create.mockRejectedValue(unique());
    prisma.alumni_regulator_correction_receipts.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...RCPT, request_digest: cdigest() });
    await expect(svc.correct(CTX, 's-1', CDTO)).resolves.toEqual(RCPT);

    prisma.alumni_regulator_correction_receipts.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...RCPT, request_digest: 'bad' });
    await expect(svc.correct(CTX, 's-1', CDTO)).rejects.toBeInstanceOf(
      ConflictException,
    );

    prisma.alumni_regulator_correction_receipts.findFirst.mockResolvedValue(
      null,
    );
    await expect(svc.correct(CTX, 's-1', CDTO)).rejects.toMatchObject({
      code: 'P2002',
    });

    tx.alumni_regulator_correction_receipts.create.mockRejectedValue(
      new Error('db down'),
    );
    await expect(svc.correct(CTX, 's-1', CDTO)).rejects.toThrow('db down');
  });
});
