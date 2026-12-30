import { HttpException } from '@nestjs/common';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  INITIATE_BODY,
  PAYROLL_ENV,
  PayrollFixture,
  PREPARER,
  RECOVERY,
  EMP1_USER,
} from './payroll-test-fixture';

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

const DISABLED = { status: 403, code: 'RELEASE.OPERATION.DISABLED' };

describe('FR-025: payroll stays disabled until an approved employer profile enables it', () => {
  let f: PayrollFixture;

  afterEach(() => f?.restoreEnv());

  it('FR-025: with no profile flag, the create-run route is refused with the registered disabled code', async () => {
    f = await createPayrollFixture({
      ...PAYROLL_ENV,
      PAYROLL_ENABLED: undefined,
    });

    expect(
      await refusalOf(() =>
        f.controller.createRun(f.req(PREPARER), createRunDto()),
      ),
    ).toEqual(DISABLED);
  });

  it('FR-025: enabling the flag without an approved employer profile reference is still refused', async () => {
    f = await createPayrollFixture({
      ...PAYROLL_ENV,
      PAYROLL_APPROVED_PROFILE_REF: undefined,
    });

    expect(
      await refusalOf(() =>
        f.controller.createRun(f.req(PREPARER), createRunDto()),
      ),
    ).toEqual(DISABLED);
  });

  it('FR-025: no rule set for the employer country keeps payroll unavailable even when the profile is enabled', async () => {
    f = await createPayrollFixture();

    expect(
      await refusalOf(() =>
        f.controller.createRun(f.req(PREPARER), {
          ...createRunDto(),
          countryCode: 'KE',
          currency: 'KES',
        }),
      ),
    ).toMatchObject({ status: 422, code: 'payroll.rule_set_unavailable' });
  });

  it('FR-025: switching the profile off stops every payroll route, while restricted recovery of an initiated payment stays reachable', async () => {
    f = await createPayrollFixture();
    const { runId } = await f.controller.createRun(
      f.req(PREPARER),
      createRunDto(),
    );
    await f.controller.calculate(f.req(PREPARER), runId);
    await f.controller.approve(f.req(APPROVER), runId);
    await f.controller.createInstructions(
      f.req(APPROVER),
      runId,
      INITIATE_BODY,
    );
    const before = await f.controller.paymentSummary(f.req(APPROVER), runId);

    process.env.PAYROLL_ENABLED = 'false';

    const req = f.req(APPROVER);
    const attempts = [
      () => f.controller.createRun(f.req(PREPARER), createRunDto()),
      () => f.controller.calculate(f.req(PREPARER), runId),
      () => f.controller.approve(req, runId),
      () => f.controller.createInstructions(req, runId, INITIATE_BODY),
      () => f.controller.paymentSummary(req, runId),
      () =>
        f.payslips.payslip(
          f.req(EMP1_USER),
          runId,
          'e1111111-1111-4111-8111-111111111111',
        ),
      () => f.aggregates.aggregate(req, runId, { purpose: 'payroll' }),
    ];
    const refused: Array<{ status: number; code?: string }> = [];
    for (const attempt of attempts) refused.push(await refusalOf(attempt));
    expect(refused).toEqual(attempts.map(() => DISABLED));

    // FR-018: the recovery view is deliberately outside the profile switch.
    expect(
      (await f.recovery.instructionStates(f.req(RECOVERY), runId)).instructions,
    ).toHaveLength(2);

    process.env.PAYROLL_ENABLED = 'true';
    expect(await f.controller.paymentSummary(req, runId)).toEqual(before);
  });
});
