import { HttpException } from '@nestjs/common';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  PayrollFixture,
  PREPARER,
  seedPayrollStaff,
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

describe('frozen cohort: stale source requires a linked version (FR-006)', () => {
  let f: PayrollFixture;

  beforeEach(async () => {
    f = await createPayrollFixture();
  });

  afterEach(() => f.restoreEnv());

  /** Durable line rows, projected so any rewrite of a column would show. */
  const lineRows = () =>
    f.db.__tables.payroll_lines
      .map((l) =>
        [
          l.calculation_id,
          l.ordinal,
          l.employee_id,
          l.kind,
          l.amount_text,
          l.currency,
          l.rule_id ?? '',
          l.source_ref,
        ].join('|'),
      )
      .sort();

  it('FR-006: a stale source opens a linked version, the frozen version is untouched, and an unlisted employee never enters it', async () => {
    const dto = createRunDto();
    const run = await f.controller.createRun(f.req(PREPARER), dto);
    const frozen = await f.controller.calculate(f.req(PREPARER), run.runId);
    const frozenNet = frozen.result.lines
      .filter((l) => l.kind === 'NET')
      .map((l) => l.employeeId);
    expect(frozenNet).toEqual([
      'e1111111-1111-4111-8111-111111111111',
      'e2222222-2222-4222-8222-222222222222',
    ]);
    await f.controller.approve(f.req(APPROVER), run.runId);

    // A late hire and a changed time input are both source changes.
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
        members: [
          ...dto.members.map((m) =>
            m.employeeId === 'e2222222-2222-4222-8222-222222222222'
              ? { ...m, inputsDigest: 'sha256:inputs-emp-2-revised' }
              : m,
          ),
          lateHire,
        ],
      },
    );
    if (!changed.changed) throw new Error('expected a source change');
    expect(changed.change).toMatchObject({
      added: ['e3333333-3333-4333-8333-333333333333'],
      modified: ['e2222222-2222-4222-8222-222222222222'],
      removed: [],
    });
    expect(changed.run).toMatchObject({ version: 2, status: 'FROZEN' });
    expect(changed.supersededRunId).toBe(run.runId);

    // The frozen version is closed: it cannot calculate, approve or export.
    expect(
      await codeOf(() => f.controller.calculate(f.req(PREPARER), run.runId)),
    ).toBe('payroll.run_state_invalid');
    expect(
      await codeOf(() =>
        f.exports.generateBankFile(f.actor(APPROVER), run.runId),
      ),
    ).toBe('payroll.approval_stale');

    // The linked version is the only place the late hire can be calculated.
    const successorId = changed.run?.runId ?? '';
    const next = await f.controller.calculate(f.req(PREPARER), successorId);
    expect(
      next.result.lines
        .filter((l) => l.kind === 'NET')
        .map((l) => l.employeeId),
    ).toEqual([
      'e1111111-1111-4111-8111-111111111111',
      'e2222222-2222-4222-8222-222222222222',
      'e3333333-3333-4333-8333-333333333333',
    ]);
    expect(next.result.cohortDigest).not.toBe(frozen.result.cohortDigest);
  });

  it('FR-006: an unchanged source opens no version and leaves the approved run calculable', async () => {
    const dto = createRunDto();
    const run = await f.controller.createRun(f.req(PREPARER), dto);
    await f.controller.calculate(f.req(PREPARER), run.runId);
    await f.controller.approve(f.req(APPROVER), run.runId);

    const same = await f.controller.sourceChange(f.req(PREPARER), run.runId, {
      members: dto.members,
    });
    expect(same).toMatchObject({ changed: false, supersededRunId: null });
    expect(
      (await f.exports.generateBankFile(f.actor(APPROVER), run.runId))
        .employeeCount,
    ).toBe(2);
  });

  it('FR-006: a removed employee leaves the linked version and the payee scope change is detected', async () => {
    const dto = createRunDto();
    const run = await f.controller.createRun(f.req(PREPARER), dto);
    const changed = await f.controller.sourceChange(
      f.req(PREPARER),
      run.runId,
      {
        members: dto.members
          .filter(
            (m) => m.employeeId !== 'e2222222-2222-4222-8222-222222222222',
          )
          .map((m) =>
            m.employeeId === 'e1111111-1111-4111-8111-111111111111'
              ? { ...m, employmentVersionId: 'emp-ver-revised' }
              : m,
          ),
      },
    );
    if (!changed.changed) throw new Error('expected a source change');
    expect(changed.change).toMatchObject({
      removed: ['e2222222-2222-4222-8222-222222222222'],
      modified: ['e1111111-1111-4111-8111-111111111111'],
      added: [],
    });
    const next = await f.controller.calculate(
      f.req(PREPARER),
      changed.run?.runId ?? '',
    );
    expect(
      next.result.lines.some(
        (l) => l.employeeId === 'e2222222-2222-4222-8222-222222222222',
      ),
    ).toBe(false);
  });

  it('BP-PAYROLL-COHORT-001 leaves the approved snapshot and its lines untouched on a source change and admits no unlisted employee', async () => {
    const dto = createRunDto();
    const run = await f.controller.createRun(f.req(PREPARER), dto);
    await f.controller.calculate(f.req(PREPARER), run.runId);
    await f.controller.approve(f.req(APPROVER), run.runId);
    const linesBefore = lineRows();
    const approvedBefore = await f.runsRead.get(f.req(APPROVER), run.runId);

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
    expect(changed.changed).toBe(true);

    // The approved version's stored lines and digests are unchanged: nothing was edited in place.
    expect(lineRows()).toEqual(linesBefore);
    const approvedAfter = await f.runsRead.get(f.req(APPROVER), run.runId);
    expect(approvedAfter).toMatchObject({
      cohortDigest: approvedBefore.cohortDigest,
      calculationDigest: approvedBefore.calculationDigest,
      status: 'CLOSED',
      approvalCurrent: false,
    });

    // The late hire exists only in the linked successor, never in the frozen cohort.
    expect(
      f.db.__tables.payroll_cohort_members
        .filter((m) => m.run_id === run.runId)
        .map((m) => m.employee_id)
        .sort(),
    ).toEqual([
      'e1111111-1111-4111-8111-111111111111',
      'e2222222-2222-4222-8222-222222222222',
    ]);
  });
});
