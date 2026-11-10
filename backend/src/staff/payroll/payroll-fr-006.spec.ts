import { HttpException } from '@nestjs/common';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  PayrollFixture,
  PREPARER,
} from './payroll-test-fixture';

/** Returns the stable refusal code carried in an HTTP exception body. */
function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (err) {
    if (err instanceof HttpException) {
      const body = err.getResponse() as { code?: string };
      return body.code;
    }
    throw err;
  }
  throw new Error('expected a refusal');
}

describe('frozen cohort: stale source requires a linked version (FR-006)', () => {
  let f: PayrollFixture;

  beforeEach(async () => {
    f = await createPayrollFixture();
  });

  afterEach(() => f.restoreEnv());

  it('FR-006: a stale source opens a linked version, the frozen version is untouched, and an unlisted employee never enters it', () => {
    const dto = createRunDto();
    const run = f.controller.createRun(f.req(PREPARER), dto);
    const frozen = f.controller.calculate(f.req(PREPARER), run.runId);
    const frozenNet = frozen.result.lines
      .filter((l) => l.kind === 'NET')
      .map((l) => l.employeeId);
    expect(frozenNet).toEqual(['emp-1', 'emp-2']);
    f.controller.approve(f.req(APPROVER), run.runId);

    // A late hire and a changed time input are both source changes.
    const lateHire = {
      employeeId: 'emp-3',
      employmentVersionId: 'emp-ver-emp-3',
      compensationVersionId: 'comp-ver-emp-3',
      payeeAccountId: 'payee-acct-emp-3-7777',
      inputsDigest: 'sha256:inputs-emp-3',
      userId: 'user-emp-3',
      base: { amount: '900.00', currency: 'ZAR' },
      adjustments: [],
    };
    const changed = f.controller.sourceChange(f.req(PREPARER), run.runId, {
      members: [
        ...dto.members.map((m) =>
          m.employeeId === 'emp-2'
            ? { ...m, inputsDigest: 'sha256:inputs-emp-2-revised' }
            : m,
        ),
        lateHire,
      ],
    });
    if (!changed.changed) throw new Error('expected a source change');
    expect(changed.change).toMatchObject({
      added: ['emp-3'],
      modified: ['emp-2'],
      removed: [],
    });
    expect(changed.run).toMatchObject({ version: 2, status: 'FROZEN' });
    expect(changed.supersededRunId).toBe(run.runId);

    // The frozen version is closed: it cannot calculate, approve or export.
    expect(
      codeOf(() => f.controller.calculate(f.req(PREPARER), run.runId)),
    ).toBe('payroll.run_state_invalid');
    expect(
      codeOf(() => f.exports.generateBankFile(f.actor(APPROVER), run.runId)),
    ).toBe('payroll.approval_stale');

    // The linked version is the only place the late hire can be calculated.
    const successorId = changed.run?.runId ?? '';
    const next = f.controller.calculate(f.req(PREPARER), successorId);
    expect(
      next.result.lines
        .filter((l) => l.kind === 'NET')
        .map((l) => l.employeeId),
    ).toEqual(['emp-1', 'emp-2', 'emp-3']);
    expect(next.result.cohortDigest).not.toBe(frozen.result.cohortDigest);
  });

  it('FR-006: an unchanged source opens no version and leaves the approved run calculable', () => {
    const dto = createRunDto();
    const run = f.controller.createRun(f.req(PREPARER), dto);
    f.controller.calculate(f.req(PREPARER), run.runId);
    f.controller.approve(f.req(APPROVER), run.runId);

    const same = f.controller.sourceChange(f.req(PREPARER), run.runId, {
      members: dto.members,
    });
    expect(same).toMatchObject({ changed: false, supersededRunId: null });
    expect(
      f.exports.generateBankFile(f.actor(APPROVER), run.runId).employeeCount,
    ).toBe(2);
  });

  it('FR-006: a removed employee leaves the linked version and the payee scope change is detected', () => {
    const dto = createRunDto();
    const run = f.controller.createRun(f.req(PREPARER), dto);
    const changed = f.controller.sourceChange(f.req(PREPARER), run.runId, {
      members: dto.members
        .filter((m) => m.employeeId !== 'emp-2')
        .map((m) =>
          m.employeeId === 'emp-1'
            ? { ...m, payeeAccountId: 'payee-acct-emp-1-0001' }
            : m,
        ),
    });
    if (!changed.changed) throw new Error('expected a source change');
    expect(changed.change).toMatchObject({
      removed: ['emp-2'],
      modified: ['emp-1'],
      added: [],
    });
    const next = f.controller.calculate(
      f.req(PREPARER),
      changed.run?.runId ?? '',
    );
    expect(next.result.lines.some((l) => l.employeeId === 'emp-2')).toBe(false);
  });
});
