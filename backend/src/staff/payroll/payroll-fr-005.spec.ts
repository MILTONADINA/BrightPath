import { HttpException } from '@nestjs/common';
import {
  PAYROLL_COHORT_DUPLICATE,
  PAYROLL_COHORT_EMPTY,
} from './payroll-cohort';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  PayrollFixture,
  PREPARER,
  TENANT,
  seedPayrollStaff,
} from './payroll-test-fixture';

/** Returns the stable refusal status and code carried in an HTTP exception. */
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

const netEmployees = (lines: { kind: string; employeeId: string }[]) =>
  lines.filter((l) => l.kind === 'NET').map((l) => l.employeeId);

describe('US-29.2: a run freezes one cohort and its source snapshot (FR-005)', () => {
  let f: PayrollFixture;

  beforeEach(async () => {
    f = await createPayrollFixture();
  });

  afterEach(() => f.restoreEnv());

  it('FR-005: the frozen run calculates exactly the frozen employees, sorted, and an empty or duplicated cohort is refused', async () => {
    const dto = createRunDto();
    const run = await f.controller.createRun(f.req(PREPARER), dto);
    const calc = await f.controller.calculate(f.req(PREPARER), run.runId);
    expect(netEmployees(calc.result.lines)).toEqual([
      'e1111111-1111-4111-8111-111111111111',
      'e2222222-2222-4222-8222-222222222222',
    ]);

    expect(
      await refusalOf(() =>
        f.controller.createRun(f.req(PREPARER), { ...dto, members: [] }),
      ),
    ).toEqual({ status: 422, code: PAYROLL_COHORT_EMPTY });
    expect(
      await refusalOf(() =>
        f.controller.createRun(f.req(PREPARER), {
          ...dto,
          members: [dto.members[0], dto.members[0]],
        }),
      ),
    ).toEqual({ status: 422, code: PAYROLL_COHORT_DUPLICATE });
  });

  it('FR-005: a compensation change after the freeze leaves the frozen snapshot unchanged and opens a linked version', async () => {
    const dto = createRunDto();
    const run = await f.controller.createRun(f.req(PREPARER), dto);
    const frozen = await f.controller.calculate(f.req(PREPARER), run.runId);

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
    if (!changed.changed || changed.run === null) {
      throw new Error('expected a linked version');
    }
    expect(changed).toMatchObject({
      changed: true,
      supersededRunId: run.runId,
    });
    expect(changed.run).toMatchObject({ version: 2, status: 'FROZEN' });

    // The frozen version is closed; its snapshot digest is not re-derived.
    expect(
      await refusalOf(() => f.controller.calculate(f.req(PREPARER), run.runId)),
    ).toEqual({ status: 409, code: 'payroll.run_state_invalid' });

    // The linked version carries a new cohort digest over the changed source.
    const next = await f.controller.calculate(
      f.req(PREPARER),
      changed.run.runId,
    );
    expect(next.result.cohortDigest).not.toBe(frozen.result.cohortDigest);
    expect(netEmployees(next.result.lines)).toEqual([
      'e1111111-1111-4111-8111-111111111111',
      'e2222222-2222-4222-8222-222222222222',
    ]);
  });

  it('FR-005: a source report with no change keeps the same frozen cohort and opens no version', async () => {
    const dto = createRunDto();
    const run = await f.controller.createRun(f.req(PREPARER), dto);
    const frozen = await f.controller.calculate(f.req(PREPARER), run.runId);

    const same = await f.controller.sourceChange(f.req(PREPARER), run.runId, {
      members: dto.members,
    });
    expect(same).toMatchObject({ changed: false, invalidatedApprovals: 0 });

    const again = await f.controller.calculate(f.req(PREPARER), run.runId);
    expect(again.result.cohortDigest).toBe(frozen.result.cohortDigest);
    expect(netEmployees(again.result.lines)).toEqual([
      'e1111111-1111-4111-8111-111111111111',
      'e2222222-2222-4222-8222-222222222222',
    ]);
  });

  it('FR-005: an employee hired after the freeze never enters the frozen run; only the linked version can carry them', async () => {
    const dto = createRunDto();
    const run = await f.controller.createRun(f.req(PREPARER), dto);
    await f.controller.calculate(f.req(PREPARER), run.runId);
    await f.controller.approve(f.req(APPROVER), run.runId);

    const lateHire = {
      employeeId: 'e3333333-3333-4333-8333-333333333333',
      employmentVersionId: 'emp-ver-emp-3',
      compensationVersionId: 'comp-ver-emp-3',
      inputsDigest: 'sha256:inputs-emp-3',
      userId: 'user-emp-3',
      base: { amount: '900.00', currency: 'ZAR' },
      adjustments: [],
    };
    seedPayrollStaff(f.db, [lateHire.employeeId]);
    const changed = await f.controller.sourceChange(
      f.req(PREPARER),
      run.runId,
      {
        members: [...dto.members, lateHire],
      },
    );
    if (!changed.changed || changed.run === null) {
      throw new Error('expected a linked version');
    }

    expect(
      await refusalOf(() => f.controller.calculate(f.req(PREPARER), run.runId)),
    ).toEqual({ status: 409, code: 'payroll.run_state_invalid' });
    const next = await f.controller.calculate(
      f.req(PREPARER),
      changed.run.runId,
    );
    expect(netEmployees(next.result.lines)).toEqual([
      'e1111111-1111-4111-8111-111111111111',
      'e2222222-2222-4222-8222-222222222222',
      'e3333333-3333-4333-8333-333333333333',
    ]);
  });

  it('BP-PAYROLL-COHORT-001 freezes one cohort with its employment, compensation, input and rule-set versions as a durable snapshot', async () => {
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());

    const row = f.db.__tables.payroll_runs.find((r) => r.id === run.runId);
    if (!row) throw new Error('expected the frozen run row');
    expect(row).toMatchObject({
      tenant_id: TENANT,
      version: 1,
      parent_run_id: null,
      status: 'FROZEN',
      country_code: 'ZA',
      currency: 'ZAR',
      member_count: 2,
      cohort_digest: run.cohortDigest,
    });
    expect(new Date(row.period_start).toISOString().slice(0, 10)).toBe(
      '2026-11-01',
    );
    expect(new Date(row.period_end).toISOString().slice(0, 10)).toBe(
      '2026-11-30',
    );

    // The rule set, its provenance, effective window and rounding policy are frozen with the run.
    const ruleSet = f.db.__tables.payroll_rule_sets.find(
      (r) => r.id === row.rule_set_id,
    );
    expect(ruleSet).toMatchObject({
      country_code: 'ZA',
      version: 'rs-za-2026',
      status: 'APPROVED',
      rounding_policy: 'HALF_EVEN:2',
      provenance_ref: 'authority:sandbox-fixture@v1',
    });
    expect(new Date(ruleSet?.effective_from).toISOString().slice(0, 10)).toBe(
      '2026-01-01',
    );
    expect(new Date(ruleSet?.effective_to).toISOString().slice(0, 10)).toBe(
      '2026-12-31',
    );

    // Every frozen member carries the exact employment, compensation, payee and input versions.
    const members = f.db.__tables.payroll_cohort_members
      .filter((m) => m.run_id === run.runId)
      .sort((a, b) =>
        String(a.employee_id).localeCompare(String(b.employee_id)),
      )
      .map((m) => ({
        employeeId: m.employee_id,
        employmentVersionId: m.employment_version_id,
        compensationVersionId: m.compensation_version_id,
        inputsDigest: m.inputs_digest,
      }));
    expect(members).toEqual(
      createRunDto().members.map((m) => ({
        employeeId: m.employeeId,
        employmentVersionId: m.employmentVersionId,
        compensationVersionId: m.compensationVersionId,
        // D29-STORED-FIGURES: the digest of the stored pay terms read.
        inputsDigest: f.db.__tables.payroll_pay_terms.find(
          (row) => row.id === m.compensationVersionId,
        )?.content_digest,
      })),
    );
  });
});
