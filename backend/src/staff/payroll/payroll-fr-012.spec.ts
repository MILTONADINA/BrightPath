import { ConflictException, NotFoundException } from '@nestjs/common';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  EMP1_USER,
  PayrollFixture,
  PREPARER,
  INITIATE_BODY,
} from './payroll-test-fixture';

describe('payroll calculation non-effects (FR-012)', () => {
  let f: PayrollFixture;

  beforeEach(async () => {
    f = await createPayrollFixture();
  });

  afterEach(() => f.restoreEnv());

  it('FR-012: calculation approves nothing and issues no payslip, export, instruction or settlement', async () => {
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());

    const calc = await f.controller.calculate(f.req(PREPARER), run.runId);

    expect(calc.effects).toEqual({
      approved: false,
      payslipIssued: false,
      exportIssued: false,
      providerInstructed: false,
      wageSettled: false,
    });
    expect(calc.run.status).toBe('CALCULATED');
    expect(calc.run.calculationDigest).not.toBeNull();

    await expect(
      f.payslips.payslip(
        f.req(EMP1_USER),
        run.runId,
        'e1111111-1111-4111-8111-111111111111',
      ),
    ).rejects.toThrow(NotFoundException);
    await expect(
      f.exports.generateBankFile(f.actor(APPROVER), run.runId),
    ).rejects.toThrow(ConflictException);
    await expect(
      f.controller.createInstructions(
        f.req(APPROVER),
        run.runId,
        INITIATE_BODY,
      ),
    ).rejects.toThrow(ConflictException);
    expect(
      await f.controller.paymentSummary(f.req(APPROVER), run.runId),
    ).toEqual({
      currencies: [],
      // FR-022: unresolved value is reported per currency; none here.
      unresolved: [],
      instructions: [],
    });

    // Approval is still a separate step that the calculation did not take.
    const approved = await f.controller.approve(f.req(APPROVER), run.runId);
    expect(approved.approval.status).toBe('APPROVED');
  });

  it('BP-PAYROLL-EXACT-LINE-001 calculation alone approves, issues, instructs and settles nothing in the durable store', async () => {
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    await f.controller.calculate(f.req(PREPARER), run.runId);

    expect(await f.runsRead.get(f.req(APPROVER), run.runId)).toMatchObject({
      status: 'CALCULATED',
      approvalCurrent: false,
      instructionCount: 0,
    });
    expect(f.db.__tables.payroll_approvals).toEqual([]);
    expect(f.db.__tables.payroll_approval_invalidations).toEqual([]);
    expect(f.db.__tables.payroll_payslips).toEqual([]);
    expect(f.db.__tables.payroll_exports).toEqual([]);
    expect(f.db.__tables.payroll_instructions).toEqual([]);
    expect(f.db.__tables.payroll_settlements).toEqual([]);
    expect(f.db.__tables.payroll_returns).toEqual([]);
  });
});
