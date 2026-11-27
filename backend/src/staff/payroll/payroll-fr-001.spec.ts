import { HttpException } from '@nestjs/common';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  PAYROLL_ENV,
  PayrollFixture,
  PREPARER,
} from './payroll-test-fixture';

/** Returns the stable refusal code and HTTP status carried in an exception. */
async function refusalOf(
  fn: () => unknown,
): Promise<{ status: number; code?: string }> {
  try {
    await fn();
  } catch (err) {
    if (err instanceof HttpException) {
      const body = err.getResponse() as { code?: string };
      return { status: err.getStatus(), code: body.code };
    }
    throw err;
  }
  throw new Error('expected a refusal');
}

/** The preparer also holds payroll.approve, so only the separation policy stops self-approval. */
function preparerCanApproveDto() {
  const dto = createRunDto();
  return {
    ...dto,
    grants: [
      ...dto.grants,
      { principalId: PREPARER, capabilities: ['payroll.approve'] },
    ],
  };
}

describe('US-29.3: independent approval binds the exact cohort and calculation (FR-001)', () => {
  let f: PayrollFixture;

  afterEach(() => f?.restoreEnv());

  it('FR-001: the preparer cannot self-approve through the route where the profile forbids it', async () => {
    f = await createPayrollFixture();
    const run = await f.controller.createRun(
      f.req(PREPARER),
      preparerCanApproveDto(),
    );
    await f.controller.calculate(f.req(PREPARER), run.runId);

    expect(
      await refusalOf(() => f.controller.approve(f.req(PREPARER), run.runId)),
    ).toEqual({ status: 403, code: 'payroll.self_approval_denied' });
  });

  it('FR-001: a second authorized approver binds the exact cohort and calculation digests through the route', async () => {
    f = await createPayrollFixture();
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    const calc = await f.controller.calculate(f.req(PREPARER), run.runId);
    const { approval } = await f.controller.approve(f.req(APPROVER), run.runId);

    expect(approval).toMatchObject({
      runId: run.runId,
      runVersion: 1,
      approverId: APPROVER,
      cohortDigest: calc.run.cohortDigest,
      calculationDigest: calc.run.calculationDigest,
      status: 'APPROVED',
    });
    expect(approval.cohortDigest).toMatch(/^sha256:/);
    expect(approval.calculationDigest).toMatch(/^sha256:/);
  });

  it('FR-001: where the profile permits it, the preparer may approve their own run', async () => {
    f = await createPayrollFixture({
      ...PAYROLL_ENV,
      PAYROLL_SEPARATION_OF_DUTIES: 'false',
    });
    const run = await f.controller.createRun(
      f.req(PREPARER),
      preparerCanApproveDto(),
    );
    await f.controller.calculate(f.req(PREPARER), run.runId);

    const { approval } = await f.controller.approve(f.req(PREPARER), run.runId);
    expect(approval).toMatchObject({
      approverId: PREPARER,
      status: 'APPROVED',
    });
  });

  it('FR-001: an approver without payroll.approve is refused through the route; a role label is not enough', async () => {
    f = await createPayrollFixture();
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    await f.controller.calculate(f.req(PREPARER), run.runId);

    expect(
      await refusalOf(() =>
        f.controller.approve(f.req('unlisted-1'), run.runId),
      ),
    ).toEqual({ status: 403, code: 'payroll.capability_missing' });
  });

  it('FR-001: a missing separation policy refuses approval instead of assuming a default', async () => {
    f = await createPayrollFixture({
      ...PAYROLL_ENV,
      PAYROLL_SEPARATION_OF_DUTIES: undefined,
    });
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    await f.controller.calculate(f.req(PREPARER), run.runId);

    expect(
      await refusalOf(() => f.controller.approve(f.req(APPROVER), run.runId)),
    ).toEqual({ status: 422, code: 'payroll.approval_policy_missing' });
  });

  it('BP-PAYROLL-APPROVAL-001 denies preparer self-approval and binds a second approver to the exact cohort and calculation', async () => {
    f = await createPayrollFixture();
    const run = await f.controller.createRun(
      f.req(PREPARER),
      preparerCanApproveDto(),
    );
    const calc = await f.controller.calculate(f.req(PREPARER), run.runId);

    // The preparer holds payroll.approve here, so only separation of duties refuses.
    expect(
      await refusalOf(() => f.controller.approve(f.req(PREPARER), run.runId)),
    ).toEqual({ status: 403, code: 'payroll.self_approval_denied' });

    const { approval } = await f.controller.approve(f.req(APPROVER), run.runId);
    expect(approval).toMatchObject({
      runId: run.runId,
      runVersion: 1,
      approverId: APPROVER,
      cohortDigest: calc.result.cohortDigest,
      calculationDigest: calc.result.contentDigest,
      status: 'APPROVED',
    });

    // The same approver retrying replays the bound record; it never double-approves.
    const again = await f.controller.approve(f.req(APPROVER), run.runId);
    expect(again.replay).toBe(true);
    expect(again.approval).toEqual(approval);
  });
});
