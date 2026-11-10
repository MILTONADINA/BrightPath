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

  it('FR-018: an initiated instruction stays reconcilable by the run recovery grant after the profile is disabled', () => {
    const run = f.controller.createRun(f.req(PREPARER), createRunDto());
    f.controller.calculate(f.req(PREPARER), run.runId);
    f.controller.approve(f.req(APPROVER), run.runId);
    expect(
      f.controller.createInstructions(
        f.req(APPROVER),
        run.runId,
        INITIATE_BODY,
      ),
    ).toMatchObject({ created: 2 });

    // Profile disabled after initiation: ordinary payroll routes refuse.
    process.env.PAYROLL_ENABLED = 'false';
    expect(() =>
      f.controller.paymentSummary(f.req(APPROVER), run.runId),
    ).toThrow(ForbiddenException);

    // The recovery grant still reads every initiated instruction and its state.
    const view = f.recovery.instructionStates(f.req(RECOVERY), run.runId);
    expect(view.instructions).toHaveLength(2);
    expect(view.instructions.map((i) => i.state)).toEqual([
      'INSTRUCTED',
      'INSTRUCTED',
    ]);
    expect(view.instructions.map((i) => i.employeeId).sort()).toEqual([
      'emp-1',
      'emp-2',
    ]);
  });

  it('FR-018: the recovery authority is read-only and confers no approval, export or instruction power', () => {
    const run = f.controller.createRun(f.req(PREPARER), createRunDto());
    f.controller.calculate(f.req(PREPARER), run.runId);

    // Same run, recovery principal: it cannot approve (no payroll.approve).
    expect(() => f.controller.approve(f.req(RECOVERY), run.runId)).toThrow(
      ForbiddenException,
    );
    expect(() =>
      f.exports.generateBankFile(f.actor(RECOVERY), run.runId),
    ).toThrow(ForbiddenException);
  });

  it('FR-018: a principal without the run recovery grant is not disclosed the instruction states', () => {
    const run = f.controller.createRun(f.req(PREPARER), createRunDto());
    f.controller.calculate(f.req(PREPARER), run.runId);
    f.controller.approve(f.req(APPROVER), run.runId);
    f.controller.createInstructions(f.req(APPROVER), run.runId, INITIATE_BODY);

    expect(() =>
      f.recovery.instructionStates(f.req(APPROVER), run.runId),
    ).toThrow(NotFoundException);
    expect(() =>
      f.recovery.instructionStates(f.req('stranger-9'), run.runId),
    ).toThrow(NotFoundException);
  });
});
