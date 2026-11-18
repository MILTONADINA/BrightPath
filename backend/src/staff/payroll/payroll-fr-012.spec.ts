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

    await expect(f.payslips.payslip(f.req(EMP1_USER), run.runId, 'emp-1'),
    ).rejects.toThrow(NotFoundException);
    await expect(f.exports.generateBankFile(f.actor(APPROVER), run.runId),
    ).rejects.toThrow(ConflictException);
    await expect(f.controller.createInstructions(
        f.req(APPROVER),
        run.runId,
        INITIATE_BODY,
      ),
    ).rejects.toThrow(ConflictException);
    expect(await f.controller.paymentSummary(f.req(APPROVER), run.runId)).toEqual({
      currencies: [],
      // FR-022: unresolved value is reported per currency; none here.
      unresolved: [],
      instructions: [],
    });

    // Approval is still a separate step that the calculation did not take.
    const approved = await f.controller.approve(f.req(APPROVER), run.runId);
    expect(approved.approval.status).toBe('APPROVED');
  });
});
