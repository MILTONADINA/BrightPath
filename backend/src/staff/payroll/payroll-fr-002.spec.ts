import { HttpException } from '@nestjs/common';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  PayrollFixture,
  PREPARER,
} from './payroll-test-fixture';

/** Returns the stable refusal code carried in an HTTP exception body. */
async function codeOf(fn: () => unknown): Promise<string | undefined> {
  try {
    await fn();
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

  it('FR-002: a source change after approval invalidates it before any export and the approval names who approved which version', async () => {
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    await f.controller.calculate(f.req(PREPARER), run.runId);
    const { approval } = await f.controller.approve(f.req(APPROVER), run.runId);

    expect(approval).toMatchObject({
      approverId: APPROVER,
      runVersion: 1,
      status: 'APPROVED',
      invalidatedReason: null,
    });
    expect(Date.parse(approval.approvedAt)).not.toBeNaN();
    expect(
      (await f.exports.generateBankFile(f.actor(APPROVER), run.runId))
        .employeeCount,
    ).toBe(2);

    // No change: the approval stands.
    const same = await f.controller.sourceChange(f.req(PREPARER), run.runId, {
      members: createRunDto().members,
    });
    expect(same).toMatchObject({ changed: false, invalidatedApprovals: 0 });
    // D29-PERIOD-ONCE-005: the period already has its file.
    expect(
      await codeOf(() =>
        f.exports.generateBankFile(f.actor(APPROVER), run.runId),
      ),
    ).toBe('payroll.period_bank_file_exists');

    // A changed compensation invalidates the approval before export.
    const changedMembers = createRunDto().members.map((m) =>
      m.employeeId === 'e1111111-1111-4111-8111-111111111111'
        ? { ...m, base: { amount: '1200.00', currency: 'ZAR' } }
        : m,
    );
    const changed = await f.controller.sourceChange(
      f.req(PREPARER),
      run.runId,
      {
        members: changedMembers,
      },
    );
    if (!changed.changed) throw new Error('expected a source change');
    expect(changed).toMatchObject({
      changed: true,
      invalidatedApprovals: 1,
      supersededRunId: run.runId,
    });
    expect(
      await codeOf(() =>
        f.exports.generateBankFile(f.actor(APPROVER), run.runId),
      ),
    ).toBe('payroll.approval_stale');
    // The superseded version cannot be re-approved or forked again.
    expect(
      await codeOf(() => f.controller.approve(f.req(APPROVER), run.runId)),
    ).toBe('payroll.run_state_invalid');
    expect(
      await codeOf(() =>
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
    await f.controller.calculate(f.req(PREPARER), successorId);
    const second = await f.controller.approve(f.req(APPROVER), successorId);
    expect(second.approval).toMatchObject({
      runVersion: 2,
      approverId: APPROVER,
    });
    // The earlier version's file still counts for the period.
    expect(
      await codeOf(() =>
        f.exports.generateBankFile(f.actor(APPROVER), successorId),
      ),
    ).toBe('payroll.period_bank_file_exists');
  });

  it('BP-PAYROLL-APPROVAL-001 invalidates an approval on a source change while keeping who approved what version and when', async () => {
    const dto = createRunDto();
    const run = await f.controller.createRun(f.req(PREPARER), dto);
    await f.controller.calculate(f.req(PREPARER), run.runId);
    const { approval } = await f.controller.approve(f.req(APPROVER), run.runId);

    const changed = await f.controller.sourceChange(
      f.req(PREPARER),
      run.runId,
      {
        members: dto.members.map((m) =>
          m.employeeId === 'e1111111-1111-4111-8111-111111111111'
            ? { ...m, base: { amount: '1200.00', currency: 'ZAR' } }
            : m,
        ),
      },
    );
    expect(changed).toMatchObject({ changed: true, invalidatedApprovals: 1 });

    const detail = await f.runsRead.get(f.req(APPROVER), run.runId);
    expect(detail.approvalCurrent).toBe(false);
    expect(detail.approvals).toHaveLength(1);
    // The approval record still names its approver, version and time; only its status moved.
    expect(detail.approvals[0]).toMatchObject({
      approverId: APPROVER,
      runVersion: 1,
      cohortDigest: approval.cohortDigest,
      calculationDigest: approval.calculationDigest,
      approvedAt: approval.approvedAt,
      status: 'INVALIDATED',
    });

    // No export can be produced from the invalidated version.
    expect(
      await codeOf(() =>
        f.exports.generateBankFile(f.actor(APPROVER), run.runId),
      ),
    ).toBe('payroll.approval_stale');
  });
});
