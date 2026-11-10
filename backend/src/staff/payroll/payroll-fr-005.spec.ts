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
} from './payroll-test-fixture';

/** Returns the stable refusal status and code carried in an HTTP exception. */
function refusalOf(fn: () => unknown): { status: number; code?: string } {
  try {
    fn();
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

  it('FR-005: the frozen run calculates exactly the frozen employees, sorted, and an empty or duplicated cohort is refused', () => {
    const dto = createRunDto();
    const run = f.controller.createRun(f.req(PREPARER), dto);
    const calc = f.controller.calculate(f.req(PREPARER), run.runId);
    expect(netEmployees(calc.result.lines)).toEqual(['emp-1', 'emp-2']);

    expect(
      refusalOf(() =>
        f.controller.createRun(f.req(PREPARER), { ...dto, members: [] }),
      ),
    ).toEqual({ status: 422, code: PAYROLL_COHORT_EMPTY });
    expect(
      refusalOf(() =>
        f.controller.createRun(f.req(PREPARER), {
          ...dto,
          members: [dto.members[0], dto.members[0]],
        }),
      ),
    ).toEqual({ status: 422, code: PAYROLL_COHORT_DUPLICATE });
  });

  it('FR-005: a compensation change after the freeze leaves the frozen snapshot unchanged and opens a linked version', () => {
    const dto = createRunDto();
    const run = f.controller.createRun(f.req(PREPARER), dto);
    const frozen = f.controller.calculate(f.req(PREPARER), run.runId);

    const changed = f.controller.sourceChange(f.req(PREPARER), run.runId, {
      members: dto.members.map((m) =>
        m.employeeId === 'emp-1'
          ? { ...m, base: { amount: '1200.00', currency: 'ZAR' } }
          : m,
      ),
    });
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
      refusalOf(() => f.controller.calculate(f.req(PREPARER), run.runId)),
    ).toEqual({ status: 409, code: 'payroll.run_state_invalid' });

    // The linked version carries a new cohort digest over the changed source.
    const next = f.controller.calculate(f.req(PREPARER), changed.run.runId);
    expect(next.result.cohortDigest).not.toBe(frozen.result.cohortDigest);
    expect(netEmployees(next.result.lines)).toEqual(['emp-1', 'emp-2']);
  });

  it('FR-005: a source report with no change keeps the same frozen cohort and opens no version', () => {
    const dto = createRunDto();
    const run = f.controller.createRun(f.req(PREPARER), dto);
    const frozen = f.controller.calculate(f.req(PREPARER), run.runId);

    const same = f.controller.sourceChange(f.req(PREPARER), run.runId, {
      members: dto.members,
    });
    expect(same).toMatchObject({ changed: false, invalidatedApprovals: 0 });

    const again = f.controller.calculate(f.req(PREPARER), run.runId);
    expect(again.result.cohortDigest).toBe(frozen.result.cohortDigest);
    expect(netEmployees(again.result.lines)).toEqual(['emp-1', 'emp-2']);
  });

  it('FR-005: an employee hired after the freeze never enters the frozen run; only the linked version can carry them', () => {
    const dto = createRunDto();
    const run = f.controller.createRun(f.req(PREPARER), dto);
    f.controller.calculate(f.req(PREPARER), run.runId);
    f.controller.approve(f.req(APPROVER), run.runId);

    const lateHire = {
      employeeId: 'emp-3',
      employmentVersionId: 'emp-ver-emp-3',
      compensationVersionId: 'comp-ver-emp-3',
      payeeAccountId: 'payee-acct-emp-3-7777',
      inputsDigest: 'sha256:inputs-emp-3',
      userId: 'user-emp-3',
      base: { amount: '900.00', currency: 'ZAR' },
      adjustments: [],
    };
    const changed = f.controller.sourceChange(f.req(PREPARER), run.runId, {
      members: [...dto.members, lateHire],
    });
    if (!changed.changed || changed.run === null) {
      throw new Error('expected a linked version');
    }

    expect(
      refusalOf(() => f.controller.calculate(f.req(PREPARER), run.runId)),
    ).toEqual({ status: 409, code: 'payroll.run_state_invalid' });
    const next = f.controller.calculate(f.req(PREPARER), changed.run.runId);
    expect(netEmployees(next.result.lines)).toEqual([
      'emp-1',
      'emp-2',
      'emp-3',
    ]);
  });
});
