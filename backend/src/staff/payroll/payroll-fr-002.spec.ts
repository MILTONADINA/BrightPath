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

describe('approval binds the exact version and is invalidated before export (FR-002)', () => {
  let f: PayrollFixture;

  beforeEach(async () => {
    f = await createPayrollFixture();
  });

  afterEach(() => f.restoreEnv());

  it('FR-002: a source change after approval invalidates it before any export and the approval names who approved which version', () => {
    const run = f.controller.createRun(f.req(PREPARER), createRunDto());
    f.controller.calculate(f.req(PREPARER), run.runId);
    const { approval } = f.controller.approve(f.req(APPROVER), run.runId);

    expect(approval).toMatchObject({
      approverId: APPROVER,
      runVersion: 1,
      status: 'APPROVED',
      invalidatedReason: null,
    });
    expect(Date.parse(approval.approvedAt)).not.toBeNaN();
    expect(
      f.exports.generateBankFile(f.actor(APPROVER), run.runId).employeeCount,
    ).toBe(2);

    // No change: the approval stands.
    const same = f.controller.sourceChange(f.req(PREPARER), run.runId, {
      members: createRunDto().members,
    });
    expect(same).toMatchObject({ changed: false, invalidatedApprovals: 0 });
    expect(
      f.exports.generateBankFile(f.actor(APPROVER), run.runId).employeeCount,
    ).toBe(2);

    // A changed compensation invalidates the approval before export.
    const changedMembers = createRunDto().members.map((m) =>
      m.employeeId === 'emp-1'
        ? { ...m, base: { amount: '1200.00', currency: 'ZAR' } }
        : m,
    );
    const changed = f.controller.sourceChange(f.req(PREPARER), run.runId, {
      members: changedMembers,
    });
    if (!changed.changed) throw new Error('expected a source change');
    expect(changed).toMatchObject({
      changed: true,
      invalidatedApprovals: 1,
      supersededRunId: run.runId,
    });
    expect(
      codeOf(() => f.exports.generateBankFile(f.actor(APPROVER), run.runId)),
    ).toBe('payroll.approval_stale');
    // The superseded version cannot be re-approved or forked again.
    expect(codeOf(() => f.controller.approve(f.req(APPROVER), run.runId))).toBe(
      'payroll.run_state_invalid',
    );
    expect(
      codeOf(() =>
        f.controller.sourceChange(f.req(PREPARER), run.runId, {
          members: changedMembers,
        }),
      ),
    ).toBe('payroll.run_state_invalid');

    // The linked version is approved on its own exact digests.
    const successor = changed.run;
    if (successor === null) throw new Error('expected a linked version');
    const successorId = successor.runId;
    expect(successor).toMatchObject({ version: 2, status: 'FROZEN' });
    f.controller.calculate(f.req(PREPARER), successorId);
    const second = f.controller.approve(f.req(APPROVER), successorId);
    expect(second.approval).toMatchObject({
      runVersion: 2,
      approverId: APPROVER,
    });
    expect(
      f.exports.generateBankFile(f.actor(APPROVER), successorId).employeeCount,
    ).toBe(2);
  });
});
