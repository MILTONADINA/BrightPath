import {
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { formatMinorUnits } from './payroll-money';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  PayrollFixture,
  PREPARER,
} from './payroll-test-fixture';

/**
 * FR-007: corrections, reversals, retroactive rules and off-cycle runs append a
 * new version linked to the prior one; the approved original is never edited.
 */
describe('payroll corrections append linked versions (FR-007)', () => {
  let f: PayrollFixture;
  let runId: string;

  beforeEach(async () => {
    f = await createPayrollFixture();
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    runId = run.runId;
    await f.controller.calculate(f.req(PREPARER), runId);
    await f.controller.approve(f.req(APPROVER), runId);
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

  it('appends version 2 linked to the approved original and replays by intent', async () => {
    const first = await f.corrections.correct(f.req(PREPARER), runId, {
      intentId: 'intent-correction-late-01',
      kind: 'LATE_RETURN',
      deltaNet: '-25.00',
    });
    expect(first.replay).toBe(false);
    expect(first.version.version).toBe(2);
    expect(first.version.parentRunId).toBe(runId);
    expect(first.version.runId).toBe(`${runId}.v2`);
    expect(first.version.correctionId).toBe('intent-correction-late-01');

    const again = await f.corrections.correct(f.req(PREPARER), runId, {
      intentId: 'intent-correction-late-01',
      kind: 'LATE_RETURN',
      deltaNet: '-25.00',
    });
    expect(again.replay).toBe(true);
    expect(again.version).toEqual(first.version);
  });

  it('a reversal and an off-cycle run chain from the latest version, never editing it', async () => {
    const v2 = await f.corrections.correct(f.req(PREPARER), runId, {
      intentId: 'intent-correction-chain-01',
      kind: 'RETROACTIVE_RULE',
      deltaNet: '-10.00',
    });
    const v3 = await f.corrections.correct(f.req(PREPARER), runId, {
      intentId: 'intent-correction-chain-02',
      kind: 'OFF_CYCLE',
      deltaNet: '10.00',
    });
    expect(v3.version.version).toBe(3);
    expect(v3.version.parentRunId).toBe(v2.version.runId);
    // The reversal returns the net to the original value exactly.
    expect(
      new Prisma.Decimal(v3.version.approvedNet).equals(
        new Prisma.Decimal(v2.version.approvedNet).plus('10.00'),
      ),
    ).toBe(true);
    expect(v3.version.approvedNet).toBe(
      formatMinorUnits(
        new Prisma.Decimal(v2.version.approvedNet).plus('10.00'),
        'ZAR',
      ),
    );
  });

  it('refuses a correction from anyone other than the preparer', async () => {
    await expect(
      f.corrections.correct(f.req(APPROVER), runId, {
        intentId: 'intent-correction-other-01',
        kind: 'OFF_CYCLE',
        deltaNet: '1.00',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('refuses a correction on a run that has no current approval', async () => {
    const other = await f.controller.createRun(
      f.req(PREPARER),
      createRunDto({ start: '2026-12-01', end: '2026-12-31' }),
    );
    await expect(
      f.corrections.correct(f.req(PREPARER), other.runId, {
        intentId: 'intent-correction-unapproved-01',
        kind: 'OFF_CYCLE',
        deltaNet: '1.00',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('FR-007: a retry with the same intent id and a different body is refused and changes nothing', async () => {
    const first = await f.corrections.correct(f.req(PREPARER), runId, {
      intentId: 'intent-correction-body-01',
      kind: 'LATE_RETURN',
      deltaNet: '-25.00',
    });
    await expect(
      f.corrections.correct(f.req(PREPARER), runId, {
        intentId: 'intent-correction-body-01',
        kind: 'LATE_RETURN',
        deltaNet: '-30.00',
      }),
    ).rejects.toThrow(ConflictException);
    await expect(
      f.corrections.correct(f.req(PREPARER), runId, {
        intentId: 'intent-correction-body-01',
        kind: 'OFF_CYCLE',
        deltaNet: '-25.00',
      }),
    ).rejects.toThrow(ConflictException);
    const again = await f.corrections.correct(f.req(PREPARER), runId, {
      intentId: 'intent-correction-body-01',
      kind: 'LATE_RETURN',
      deltaNet: '-25.00',
    });
    expect(again.replay).toBe(true);
    expect(again.version).toEqual(first.version);
    expect(again.headroom.approvedNet).toBe(first.headroom.approvedNet);
  });

  it('FR-007: a correction is pending and excluded from payable totals until a different approver approves it', async () => {
    const pending = await f.corrections.correct(f.req(PREPARER), runId, {
      intentId: 'intent-correction-sod-01',
      kind: 'LATE_RETURN',
      deltaNet: '-25.00',
    });
    expect(pending.version.status).toBe('PENDING');
    const original = pending.headroom.approvedNet;

    const approved = await f.corrections.approveCorrection(
      f.req(APPROVER),
      runId,
      'intent-correction-sod-01',
    );
    expect(approved.replay).toBe(false);
    expect(approved.version.status).toBe('APPROVED');
    expect(approved.version.approverId).toBe(APPROVER);
    expect(
      new Prisma.Decimal(approved.headroom.approvedNet)
        .minus(original)
        .toString(),
    ).toBe('-25');

    const again = await f.corrections.approveCorrection(
      f.req(APPROVER),
      runId,
      'intent-correction-sod-01',
    );
    expect(again.replay).toBe(true);
    expect(again.headroom.approvedNet).toBe(approved.headroom.approvedNet);
  });

  it('FR-007: the preparer cannot approve its own correction even with payroll.approve', async () => {
    const base = createRunDto({ start: '2026-12-01', end: '2026-12-31' });
    const run = await f.controller.createRun(f.req(PREPARER), {
      ...base,
      grants: [
        ...base.grants,
        { principalId: PREPARER, capabilities: ['payroll.approve'] },
      ],
    });
    await f.controller.calculate(f.req(PREPARER), run.runId);
    await f.controller.approve(f.req(APPROVER), run.runId);
    await f.corrections.correct(f.req(PREPARER), run.runId, {
      intentId: 'intent-correction-self-01',
      kind: 'OFF_CYCLE',
      deltaNet: '5.00',
    });
    await expect(
      f.corrections.approveCorrection(
        f.req(PREPARER),
        run.runId,
        'intent-correction-self-01',
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('FR-007: a later correction cannot be approved before its pending parent', async () => {
    await f.corrections.correct(f.req(PREPARER), runId, {
      intentId: 'intent-correction-parent-01',
      kind: 'LATE_RETURN',
      deltaNet: '-5.00',
    });
    await f.corrections.correct(f.req(PREPARER), runId, {
      intentId: 'intent-correction-child-01',
      kind: 'RETROACTIVE_RULE',
      deltaNet: '-5.00',
    });
    await expect(
      f.corrections.approveCorrection(
        f.req(APPROVER),
        runId,
        'intent-correction-child-01',
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('refuses a delta with more decimals than the currency minor units', async () => {
    await expect(
      f.corrections.correct(f.req(PREPARER), runId, {
        intentId: 'intent-correction-scale-01',
        kind: 'OFF_CYCLE',
        deltaNet: '1.001',
      }),
    ).rejects.toThrow(UnprocessableEntityException);
  });

  it('BP-PAYROLL-CORRECTION-001 appends a linked version without editing the approved original', async () => {
    const original = await f.runsRead.get(f.req(APPROVER), runId);
    const linesBefore = lineRows();

    const correction = await f.corrections.correct(f.req(PREPARER), runId, {
      intentId: 'intent-correction-fr007-01',
      kind: 'LATE_RETURN',
      deltaNet: '-25.00',
    });
    expect(correction.version).toMatchObject({
      runId: `${runId}.v2`,
      version: 2,
      parentRunId: runId,
      correctionId: 'intent-correction-fr007-01',
      status: 'PENDING',
    });
    // The appended version carries the original net less the correction, exactly.
    expect(
      new Prisma.Decimal(correction.version.approvedNet)
        .plus('25.00')
        .equals(correction.headroom.approvedNet),
    ).toBe(true);

    // Settled history is not edited in place: the original lines and digests are unchanged.
    expect(lineRows()).toEqual(linesBefore);
    expect(await f.runsRead.get(f.req(APPROVER), runId)).toMatchObject({
      cohortDigest: original.cohortDigest,
      calculationDigest: original.calculationDigest,
      correctionVersionCount: 1,
    });
  });
});
