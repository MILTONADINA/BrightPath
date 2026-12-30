import {
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  PAYROLL_ENV,
  PayrollFixture,
  PREPARER,
  RECOVERY,
  TENANT,
} from './payroll-test-fixture';

async function setup(
  threshold: string | undefined,
): Promise<{ f: PayrollFixture; runId: string }> {
  const env = { ...PAYROLL_ENV, PAYROLL_DISCLOSURE_MIN_COHORT: threshold };
  const f = await createPayrollFixture(env);
  const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
  await f.controller.calculate(f.req(PREPARER), run.runId);
  return { f, runId: run.runId };
}

describe('payroll aggregates protect small cohorts and other purposes (FR-028)', () => {
  let f: PayrollFixture;
  let runId: string;

  afterEach(() => f?.restoreEnv());

  it('FR-028: without an approved disclosure threshold the aggregate refuses rather than defaulting', async () => {
    ({ f, runId } = await setup(undefined));
    let thrown: unknown = null;
    try {
      await f.aggregates.aggregate(f.req(APPROVER), runId, {
        purpose: 'payroll',
      });
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(UnprocessableEntityException);
    expect((thrown as UnprocessableEntityException).getResponse()).toEqual({
      code: 'payroll.disclosure_rule_missing',
    });
  });

  it('FR-028: a cohort below the approved threshold is suppressed with no totals', async () => {
    ({ f, runId } = await setup('3'));
    const outcome = await f.aggregates.aggregate(f.req(APPROVER), runId, {
      purpose: 'payroll',
    });
    expect(outcome).toEqual({ status: 'SUPPRESSED', reason: 'SMALL_COHORT' });
    expect(outcome).not.toHaveProperty('totals');
  });

  it('FR-028: a sufficient cohort returns per-currency totals at minor units, with no individual identifiers', async () => {
    ({ f, runId } = await setup('2'));
    const outcome = await f.aggregates.aggregate(f.req(APPROVER), runId, {
      purpose: 'payroll',
    });
    expect(outcome).toMatchObject({ status: 'OK', employeeCount: 2 });
    if (outcome.status !== 'OK') throw new Error('expected OK');
    expect(Object.keys(outcome.totals)).toEqual(['ZAR']);
    expect(outcome.totals.ZAR).toMatch(/^\d+\.\d{2}$/);
    const body = JSON.stringify(outcome);
    expect(body).not.toContain('e1111111-1111-4111-8111-111111111111');
    expect(body).not.toContain('e2222222-2222-4222-8222-222222222222');
  });

  it('FR-028: a probe from another purpose is denied even with a sufficient cohort', async () => {
    ({ f, runId } = await setup('2'));
    for (const purpose of ['reporting', 'payroll.bank_file']) {
      try {
        await f.aggregates.aggregate(f.req(APPROVER), runId, { purpose });
        throw new Error('expected denial');
      } catch (e) {
        expect(e).toBeInstanceOf(ForbiddenException);
        expect((e as ForbiddenException).getResponse()).toEqual({
          code: 'payroll.aggregate_denied',
        });
      }
    }
  });

  it('FR-028: a probe from another tenant gets a non-disclosing 404 for the run', async () => {
    ({ f, runId } = await setup('2'));
    await expect(
      f.aggregates.aggregate(f.req(APPROVER, `${TENANT}-other`), runId, {
        purpose: 'payroll',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('FR-028: the payroll purpose is refused for an actor with no payroll.aggregate.read capability, even though the query names it', async () => {
    ({ f, runId } = await setup('2'));
    for (const principal of [PREPARER, RECOVERY]) {
      let thrown: unknown = null;
      try {
        await f.aggregates.aggregate(f.req(principal), runId, {
          purpose: 'payroll',
        });
      } catch (e) {
        thrown = e;
      }
      expect(thrown).toBeInstanceOf(ForbiddenException);
      expect((thrown as ForbiddenException).getResponse()).toEqual({
        code: 'payroll.aggregate_denied',
      });
    }
  });
});
