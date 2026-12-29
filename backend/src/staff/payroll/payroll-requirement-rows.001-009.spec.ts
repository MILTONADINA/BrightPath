import { Prisma } from '@prisma/client';
import { sandboxEvidenceSignature } from './payroll-evidence';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  INITIATE_BODY,
  PayrollFixture,
  PREPARER,
  ORG,
} from './payroll-test-fixture';
import { refusalOf } from './payroll-rows.spec-helper';

/** The preparer is also a named approver, so only the separation policy stops self-approval. */
function preparerCanApproveDto(f: PayrollFixture) {
  f.authority.name(ORG, PREPARER);
  return createRunDto();
}

const changedMembers = () =>
  createRunDto().members.map((m) =>
    m.employeeId === 'e1111111-1111-4111-8111-111111111111'
      ? { ...m, base: { amount: '1200.00', currency: 'ZAR' } }
      : m,
  );

describe('feature 29 requirement rows FR-001..FR-009', () => {
  let f: PayrollFixture;
  beforeEach(async () => {
    f = await createPayrollFixture();
  });
  afterEach(() => f.restoreEnv());

  async function calculatedRun(dto = createRunDto()) {
    const run = await f.controller.createRun(f.req(PREPARER), dto);
    const calc = await f.controller.calculate(f.req(PREPARER), run.runId);
    return { runId: run.runId, calc };
  }

  it('BP-PAYROLL-APPROVAL-001 FR-001: self-approval is denied with no approval row, and a second approver binds the exact cohort and calculation hash', async () => {
    const { runId, calc } = await calculatedRun(preparerCanApproveDto(f));
    expect(
      await refusalOf(() => f.controller.approve(f.req(PREPARER), runId)),
    ).toEqual({ status: 403, code: 'payroll.self_approval_denied' });
    expect(f.db.__tables.payroll_approvals).toHaveLength(0);

    const { approval } = await f.controller.approve(f.req(APPROVER), runId);
    expect(approval).toMatchObject({
      approverId: APPROVER,
      cohortDigest: calc.result.cohortDigest,
      calculationDigest: calc.result.contentDigest,
      status: 'APPROVED',
    });
    expect(f.db.__tables.payroll_approvals).toHaveLength(1);
  });

  it('BP-PAYROLL-APPROVAL-001 FR-002: a source change invalidates the approval before any export and the record names who approved which version and when', async () => {
    const { runId } = await calculatedRun();
    const { approval } = await f.controller.approve(f.req(APPROVER), runId);
    const changed = await f.controller.sourceChange(f.req(PREPARER), runId, {
      members: changedMembers(),
    });
    expect(changed).toMatchObject({ changed: true, invalidatedApprovals: 1 });

    expect(
      await refusalOf(() =>
        f.exports.generateBankFile(f.actor(APPROVER), runId),
      ),
    ).toEqual({ status: 409, code: 'payroll.approval_stale' });
    expect(f.db.__tables.payroll_exports).toHaveLength(0);
    const detail = await f.runsRead.get(f.req(APPROVER), runId);
    expect(detail.approvals[0]).toMatchObject({
      approverId: APPROVER,
      runVersion: 1,
      approvedAt: approval.approvedAt,
      status: 'INVALIDATED',
    });
  });

  it('BP-PAYROLL-BANK-EXPORT-001 FR-003: export bytes bind the approved cohort and currency by staff id, and producing or downloading them pays nothing', async () => {
    const { runId, calc } = await calculatedRun();
    await f.controller.approve(f.req(APPROVER), runId);
    const meta = await f.exports.generateBankFile(f.actor(APPROVER), runId);
    const file = await f.exports.retrieveBankFile(
      f.actor(APPROVER),
      runId,
      meta.exportId,
      'payroll.bank_file',
    );
    expect(file.bytes).toContain(`cohort=${calc.result.cohortDigest}`);
    expect(file.bytes).toContain(`calculation=${calc.result.contentDigest}`);
    const [, columns, ...rows] = file.bytes.trimEnd().split('\n');
    expect(columns).toBe('staff_id,currency,net_amount');
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      const [employeeId, currency, net] = row.split(',');
      expect(currency).toBe('ZAR');
      expect(net).toBe(
        calc.result.lines.find(
          (l) => l.employeeId === employeeId && l.kind === 'NET',
        )?.amount,
      );
    }
    expect(f.db.__tables.payroll_instructions).toHaveLength(0);
    expect(f.db.__tables.payroll_settlements).toHaveLength(0);
  });

  it('BP-PAYROLL-BANK-EXPORT-001 FR-004: generation and retrieval are separate operations that each re-authorize caller, purpose and object', async () => {
    const { runId } = await calculatedRun();
    await f.controller.approve(f.req(APPROVER), runId);
    const meta = await f.exports.generateBankFile(f.actor(APPROVER), runId);
    expect('bytes' in meta).toBe(false);
    expect(
      await refusalOf(() =>
        f.exports.retrieveBankFile(
          f.actor(PREPARER),
          runId,
          meta.exportId,
          'payroll.bank_file',
        ),
      ),
    ).toEqual({ status: 404, code: 'NOT_FOUND' });
    expect(
      await refusalOf(() =>
        f.exports.retrieveBankFile(
          f.actor(APPROVER),
          runId,
          meta.exportId,
          'payroll.payslip',
        ),
      ),
    ).toEqual({ status: 403, code: 'payroll.purpose_mismatch' });
    const ok = await f.exports.retrieveBankFile(
      f.actor(APPROVER),
      runId,
      meta.exportId,
      'payroll.bank_file',
    );
    expect(ok.bytes).toContain(`run=${runId}`);
  });

  it('BP-PAYROLL-COHORT-001 FR-005: the freeze snapshots exactly the authorized cohort with employment and compensation versions and the rule set', async () => {
    const dto = createRunDto();
    const run = await f.controller.createRun(f.req(PREPARER), dto);
    const members = f.db.__tables.payroll_cohort_members.filter(
      (m) => m.run_id === run.runId,
    );
    expect(members.map((m) => m.employee_id).sort()).toEqual([
      'e1111111-1111-4111-8111-111111111111',
      'e2222222-2222-4222-8222-222222222222',
    ]);
    for (const m of members) {
      expect(m.employment_version_id).toBe(`emp-ver-${m.employee_id}`);
      expect(m.compensation_version_id).toBe(`comp-ver-${m.employee_id}`);
    }
    const row = f.db.__tables.payroll_runs.find((r) => r.id === run.runId);
    expect(row).toMatchObject({ status: 'FROZEN', member_count: 2 });
    expect(
      f.db.__tables.payroll_rule_sets.find((r) => r.id === row?.rule_set_id),
    ).toMatchObject({ country_code: 'ZA', version: 'rs-za-2026' });
  });

  it('BP-PAYROLL-COHORT-001 FR-006: a post-freeze change leaves the snapshot untouched, needs a linked version and admits no unlisted employee', async () => {
    const dto = createRunDto();
    const { runId } = await calculatedRun(dto);
    const before = f.db.__tables.payroll_cohort_members
      .filter((m) => m.run_id === runId)
      .map((m) => [m.employee_id, m.compensation_version_id]);
    const changed = await f.controller.sourceChange(f.req(PREPARER), runId, {
      members: changedMembers(),
    });
    if (!changed.changed) throw new Error('expected a source change');
    expect(changed.run).toMatchObject({ version: 2, status: 'FROZEN' });
    expect(
      f.db.__tables.payroll_cohort_members
        .filter((m) => m.run_id === runId)
        .map((m) => [m.employee_id, m.compensation_version_id]),
    ).toEqual(before);
    const successorMembers = f.db.__tables.payroll_cohort_members.filter(
      (m) => m.run_id === changed.run?.runId,
    );
    expect(successorMembers.map((m) => m.employee_id).sort()).toEqual([
      'e1111111-1111-4111-8111-111111111111',
      'e2222222-2222-4222-8222-222222222222',
    ]);
  });

  it('BP-PAYROLL-CORRECTION-001 FR-007: corrections, reversals and off-cycle runs append linked versions and the settled original is never edited', async () => {
    const { runId } = await calculatedRun();
    await f.controller.approve(f.req(APPROVER), runId);
    const content = () => {
      const r = f.db.__tables.payroll_runs.find((x) => x.id === runId);
      const lines = f.db.__tables.payroll_lines.map((l) =>
        [l.employee_id, l.kind, l.amount_text, l.currency].join('|'),
      );
      return {
        digests: [r?.cohort_digest, r?.snapshot_digest],
        state: [r?.status, r?.version, r?.parent_run_id],
        lines,
      };
    };
    const before = content();

    const late = await f.corrections.correct(f.req(PREPARER), runId, {
      intentId: 'intent-row007-late',
      kind: 'LATE_RETURN',
      deltaNet: '-10.00',
    });
    const off = await f.corrections.correct(f.req(PREPARER), runId, {
      intentId: 'intent-row007-off',
      kind: 'OFF_CYCLE',
      deltaNet: '0.00',
    });
    expect(late.version).toMatchObject({ version: 2, parentRunId: runId });
    expect(off.version.version).toBe(3);
    expect(off.version.parentRunId).toBe(late.version.runId);
    expect(content()).toEqual(before);
  });

  it('BP-PAYROLL-CORRECTION-001 FR-008: a replayed export and a late correction keep exact headroom and a paid item is never re-instructed', async () => {
    const { runId } = await calculatedRun();
    await f.controller.approve(f.req(APPROVER), runId);
    await f.controller.createInstructions(
      f.req(APPROVER),
      runId,
      INITIATE_BODY,
    );
    // D29-PERIOD-ONCE-005: an instructed period gets no file.
    expect(
      await refusalOf(() =>
        f.exports.generateBankFile(f.actor(APPROVER), runId, 'intent-row008-x'),
      ),
    ).toEqual({ status: 409, code: 'payroll.period_already_instructed' });
    expect(f.db.__tables.payroll_exports).toEqual([]);

    // A replayed export of an uninstructed period stays one file.
    const g = await createPayrollFixture();
    try {
      const run = await g.controller.createRun(g.req(PREPARER), createRunDto());
      await g.controller.calculate(g.req(PREPARER), run.runId);
      await g.controller.approve(g.req(APPROVER), run.runId);
      const file = () =>
        g.exports.generateBankFile(
          g.actor(APPROVER),
          run.runId,
          'intent-row008-x',
        );
      expect((await file()).exportId).toBe((await file()).exportId);
      expect(g.db.__tables.payroll_exports).toHaveLength(1);
    } finally {
      g.restoreEnv();
    }

    // A replay of the same initiation intent never creates a second instruction per payee.
    await f.controller.createInstructions(
      f.req(APPROVER),
      runId,
      INITIATE_BODY,
    );
    expect(f.db.__tables.payroll_instructions).toHaveLength(2);

    const base = await f.corrections.correct(f.req(PREPARER), runId, {
      intentId: 'intent-row008-base',
      kind: 'OFF_CYCLE',
      deltaNet: '0.00',
    });
    const { approvedNet, committed, remaining } = base.headroom;
    expect(
      new Prisma.Decimal(committed).plus(remaining).equals(approvedNet),
    ).toBe(true);
    // A late return that would cut the net below the committed value is refused.
    expect(
      await refusalOf(() =>
        f.corrections.correct(f.req(PREPARER), runId, {
          intentId: 'intent-row008-low',
          kind: 'LATE_RETURN',
          deltaNet: new Prisma.Decimal(committed)
            .minus(approvedNet)
            .minus('0.01')
            .toString(),
        }),
      ),
    ).toMatchObject({ status: 422 });
  });

  it('BP-PAYROLL-DOCUMENT-001 FR-009: only an approved snapshot issues documents and a partial bank acknowledgement leaves the omitted payee indeterminate', async () => {
    const { runId } = await calculatedRun();
    expect(
      await refusalOf(() =>
        f.documents.issue(f.req(APPROVER), runId, {
          intentId: 'intent-row009-a',
        }),
      ),
    ).toEqual({ status: 409, code: 'PAYROLL.PAYSLIP.NOT_ISSUABLE' });
    await f.controller.approve(f.req(APPROVER), runId);
    await f.controller.createInstructions(
      f.req(APPROVER),
      runId,
      INITIATE_BODY,
    );
    const listed = [`${runId}:e1111111-1111-4111-8111-111111111111`];
    const body = {
      batchId: 'batch-row009',
      evidenceRef: 'bank-ack-row009',
      environment: 'SANDBOX' as const,
      acceptedInstructionIds: listed,
    };
    const summary = await f.controller.acceptBatch(f.req(APPROVER), runId, {
      ...body,
      signature: sandboxEvidenceSignature('sandbox-test-key', body),
    });
    const state = (e: string) =>
      summary.instructions.find((i) => i.employeeId === e)?.state;
    expect(state('e1111111-1111-4111-8111-111111111111')).toBe('ACCEPTED');
    expect(state('e2222222-2222-4222-8222-222222222222')).toBe('INDETERMINATE');
    expect(f.db.__tables.payroll_settlements).toHaveLength(0);
  });
});
