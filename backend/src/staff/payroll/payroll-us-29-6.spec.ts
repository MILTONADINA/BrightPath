import { Prisma } from '@prisma/client';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  PayrollFixture,
  PREPARER,
} from './payroll-test-fixture';

/**
 * US-29.6 (BP-PAYROLL-CORRECTION-AC-001): a late return and a retroactive rule
 * append linked versions; remaining payable headroom is conserved exactly; the
 * settled history is not edited in place.
 */
describe('payroll corrections append versions and conserve headroom (US-29.6)', () => {
  let f: PayrollFixture;
  let runId: string;

  beforeEach(async () => {
    f = await createPayrollFixture();
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    runId = run.runId;
    await f.controller.calculate(f.req(PREPARER), runId);
    await f.controller.approve(f.req(APPROVER), runId);
    // No instructions yet: nothing is committed, so a late return can reduce
    // the net. With every instruction committed, the reduction is refused
    // (covered by payroll-fr-008.spec.ts).
  });

  afterEach(() => f.restoreEnv());

  it('late return then retroactive rule: each version conserves headroom exactly', async () => {
    const base = await f.corrections.correct(f.req(PREPARER), runId, {
      intentId: 'intent-us296-base-01',
      kind: 'OFF_CYCLE',
      deltaNet: '0.00',
    });
    const originalApproved = base.headroom.approvedNet;

    const lateReturn = await f.corrections.correct(f.req(PREPARER), runId, {
      intentId: 'intent-us296-late-01',
      kind: 'LATE_RETURN',
      deltaNet: '-50.00',
    });
    const retroactive = await f.corrections.correct(f.req(PREPARER), runId, {
      intentId: 'intent-us296-retro-01',
      kind: 'RETROACTIVE_RULE',
      deltaNet: '50.00',
    });

    expect(lateReturn.version.parentRunId).toBe(base.version.runId);
    expect(retroactive.version.parentRunId).toBe(lateReturn.version.runId);
    // Net went down by 50 and back up by 50: the original approved net is restored.
    expect(retroactive.headroom.approvedNet).toBe(originalApproved);
    for (const v of [lateReturn, retroactive]) {
      const committed = new Prisma.Decimal(v.headroom.committed);
      const remaining = new Prisma.Decimal(v.headroom.remaining);
      expect(
        committed
          .plus(remaining)
          .equals(new Prisma.Decimal(v.headroom.approvedNet)),
      ).toBe(true);
    }
    // The original version was never edited: it still reports its own net.
    expect(base.version.approvedNet).toBe(originalApproved);
  });

  it('a retried late return replays the same version and applies nothing twice', async () => {
    const first = await f.corrections.correct(f.req(PREPARER), runId, {
      intentId: 'intent-us296-replay-01',
      kind: 'LATE_RETURN',
      deltaNet: '-20.00',
    });
    const retry = await f.corrections.correct(f.req(PREPARER), runId, {
      intentId: 'intent-us296-replay-01',
      kind: 'LATE_RETURN',
      deltaNet: '-20.00',
    });
    expect(retry.replay).toBe(true);
    expect(retry.version).toEqual(first.version);
    expect(retry.headroom).toEqual(first.headroom);
  });
});
