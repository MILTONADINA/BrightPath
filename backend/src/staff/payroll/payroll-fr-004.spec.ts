import { HttpException } from '@nestjs/common';
import { sha256Text } from './payroll-digest';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  OTHER_ORG,
  PayrollFixture,
  PREPARER,
} from './payroll-test-fixture';

/** Returns the HTTP status and stable body of a refused call. */
function refusalOf(fn: () => unknown): { status: number; body: unknown } {
  try {
    fn();
  } catch (err) {
    if (err instanceof HttpException) {
      return { status: err.getStatus(), body: err.getResponse() };
    }
    throw err;
  }
  throw new Error('expected a refusal');
}

describe('bank-file export generation and retrieval are separate, re-authorized operations (FR-004)', () => {
  let f: PayrollFixture;

  beforeEach(async () => {
    f = await createPayrollFixture();
  });

  afterEach(() => f.restoreEnv());

  function approvedRun() {
    const run = f.controller.createRun(f.req(PREPARER), createRunDto());
    f.controller.calculate(f.req(PREPARER), run.runId);
    f.controller.approve(f.req(APPROVER), run.runId);
    return run.runId;
  }

  it('FR-004: generation returns metadata without bytes and retrieval is a separate authorized call that verifies the content address', () => {
    const runId = approvedRun();
    const meta = f.exports.generateBankFile(f.actor(APPROVER), runId);

    // Generation hands back a reference, never the bytes, and marks nothing paid.
    expect(meta).not.toHaveProperty('bytes');
    expect(meta).toMatchObject({
      runId,
      runVersion: 1,
      purpose: 'payroll.bank_file',
      currency: 'ZAR',
      employeeCount: 2,
    });
    expect(f.controller.paymentSummary(f.req(APPROVER), runId)).toEqual({
      currencies: [],
      // FR-022: unresolved value is reported per currency; none here.
      unresolved: [],
      instructions: [],
    });

    const retrieved = f.exports.retrieveBankFile(
      f.actor(APPROVER),
      runId,
      meta.exportId,
      'payroll.bank_file',
    );
    expect(retrieved.bytes.startsWith(`# run=${runId} version=1`)).toBe(true);
    expect(sha256Text(retrieved.bytes)).toBe(meta.contentDigest);
  });

  it('FR-004: a caller without the export capability can neither generate nor learn of the export', () => {
    const runId = approvedRun();
    const meta = f.exports.generateBankFile(f.actor(APPROVER), runId);

    expect(
      refusalOf(() => f.exports.generateBankFile(f.actor(PREPARER), runId)),
    ).toMatchObject({
      status: 403,
      body: { code: 'payroll.capability_missing' },
    });
    expect(
      refusalOf(() =>
        f.exports.retrieveBankFile(
          f.actor(PREPARER),
          runId,
          meta.exportId,
          'payroll.bank_file',
        ),
      ),
    ).toMatchObject({ status: 404, body: { code: 'NOT_FOUND' } });
  });

  it('FR-004: retrieval for a different purpose is refused and an unknown export is not disclosed', () => {
    const runId = approvedRun();
    const meta = f.exports.generateBankFile(f.actor(APPROVER), runId);

    expect(
      refusalOf(() =>
        f.exports.retrieveBankFile(
          f.actor(APPROVER),
          runId,
          meta.exportId,
          'payroll.payslip',
        ),
      ),
    ).toMatchObject({
      status: 403,
      body: { code: 'payroll.purpose_mismatch' },
    });
    expect(
      refusalOf(() =>
        f.exports.retrieveBankFile(
          f.actor(APPROVER),
          runId,
          'no-such-export',
          'payroll.bank_file',
        ),
      ),
    ).toMatchObject({ status: 404 });
  });

  it('FR-004: another tenant or another school cannot generate or retrieve the export', () => {
    const runId = approvedRun();
    const meta = f.exports.generateBankFile(f.actor(APPROVER), runId);
    const otherTenant = { ...f.actor(APPROVER), tenantId: 'tenant-b' };
    const otherSchool = {
      ...f.actor(APPROVER),
      organizationScope: { tenantWide: false, organizationIds: [OTHER_ORG] },
    };

    for (const outsider of [otherTenant, otherSchool]) {
      expect(
        refusalOf(() => f.exports.generateBankFile(outsider, runId)),
      ).toMatchObject({ status: 404 });
      expect(
        refusalOf(() =>
          f.exports.retrieveBankFile(
            outsider,
            runId,
            meta.exportId,
            'payroll.bank_file',
          ),
        ),
      ).toMatchObject({ status: 404 });
    }
  });

  it('FR-004: a retained export is no longer retrievable once its approval is invalidated', () => {
    const dto = createRunDto();
    const run = f.controller.createRun(f.req(PREPARER), dto);
    f.controller.calculate(f.req(PREPARER), run.runId);
    f.controller.approve(f.req(APPROVER), run.runId);
    const meta = f.exports.generateBankFile(f.actor(APPROVER), run.runId);

    const changed = f.controller.sourceChange(f.req(PREPARER), run.runId, {
      members: dto.members.map((m) =>
        m.employeeId === 'emp-1'
          ? { ...m, base: { amount: '1500.00', currency: 'ZAR' } }
          : m,
      ),
    });
    expect(changed.changed).toBe(true);

    expect(
      refusalOf(() =>
        f.exports.retrieveBankFile(
          f.actor(APPROVER),
          run.runId,
          meta.exportId,
          'payroll.bank_file',
        ),
      ),
    ).toMatchObject({
      status: 409,
      body: { code: 'payroll.approval_stale' },
    });
  });
});
