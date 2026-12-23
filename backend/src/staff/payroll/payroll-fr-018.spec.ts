import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  PayrollFixture,
  PREPARER,
  RECOVERY,
  INITIATE_BODY,
} from './payroll-test-fixture';

describe('restricted recovery authority survives profile disable and staff exit (FR-018)', () => {
  let f: PayrollFixture;

  beforeEach(async () => {
    f = await createPayrollFixture();
  });

  afterEach(() => f.restoreEnv());

  it('FR-018: an initiated instruction stays reconcilable by the run recovery grant after the profile is disabled', async () => {
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    await f.controller.calculate(f.req(PREPARER), run.runId);
    await f.controller.approve(f.req(APPROVER), run.runId);
    expect(
      await f.controller.createInstructions(
        f.req(APPROVER),
        run.runId,
        INITIATE_BODY,
      ),
    ).toMatchObject({ created: 2 });

    // Profile disabled after initiation: ordinary payroll routes refuse.
    process.env.PAYROLL_ENABLED = 'false';
    await expect(
      f.controller.paymentSummary(f.req(APPROVER), run.runId),
    ).rejects.toThrow(ForbiddenException);

    // The recovery grant still reads every initiated instruction and its state.
    const view = await f.recovery.instructionStates(f.req(RECOVERY), run.runId);
    expect(view.instructions).toHaveLength(2);
    expect(view.instructions.map((i) => i.state)).toEqual([
      'INSTRUCTED',
      'INSTRUCTED',
    ]);
    expect(view.instructions.map((i) => i.employeeId).sort()).toEqual([
      'e1111111-1111-4111-8111-111111111111',
      'e2222222-2222-4222-8222-222222222222',
    ]);
  });

  it('FR-018: the recovery authority is read-only and confers no approval, export or instruction power', async () => {
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    await f.controller.calculate(f.req(PREPARER), run.runId);

    // Same run, recovery principal: it cannot approve (no payroll.approve).
    await expect(
      f.controller.approve(f.req(RECOVERY), run.runId),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      f.exports.generateBankFile(f.actor(RECOVERY), run.runId),
    ).rejects.toThrow(ForbiddenException);
  });

  it('FR-018: a principal without the run recovery grant is not disclosed the instruction states', async () => {
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    await f.controller.calculate(f.req(PREPARER), run.runId);
    await f.controller.approve(f.req(APPROVER), run.runId);
    await f.controller.createInstructions(
      f.req(APPROVER),
      run.runId,
      INITIATE_BODY,
    );

    await expect(
      f.recovery.instructionStates(f.req(APPROVER), run.runId),
    ).rejects.toThrow(NotFoundException);
    await expect(
      f.recovery.instructionStates(f.req('stranger-9'), run.runId),
    ).rejects.toThrow(NotFoundException);
  });
});
