import { UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  PayrollFixture,
  PREPARER,
  INITIATE_BODY,
} from './payroll-test-fixture';

/**
 * FR-008: replayed or late events preserve exact remaining payable headroom.
 * Headroom is approved net minus every live instruction; a correction may not
 * take the approved net below what is already committed.
 */
describe('payroll remaining headroom stays exact (FR-008)', () => {
  let f: PayrollFixture;
  let runId: string;

  beforeEach(async () => {
    f = await createPayrollFixture();
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    runId = run.runId;
    await f.controller.calculate(f.req(PREPARER), runId);
    await f.controller.approve(f.req(APPROVER), runId);
    await f.controller.createInstructions(f.req(APPROVER), runId, INITIATE_BODY);
  });

  afterEach(() => f.restoreEnv());

  it('reports committed plus remaining equal to approved net, exactly', async () => {
    const base = await f.corrections.correct(f.req(PREPARER), runId, {
      intentId: 'intent-headroom-base-01',
      kind: 'OFF_CYCLE',
      deltaNet: '0.00',
    });
    const { approvedNet, committed, remaining, returnedReleased } =
      base.headroom;
    const sum = new Prisma.Decimal(committed).plus(remaining);
    expect(sum.equals(new Prisma.Decimal(approvedNet))).toBe(true);
    expect(returnedReleased).toBe('0.00');
  });

  it('refuses a correction below the committed value, and admits one at exactly it', async () => {
    const base = await f.corrections.correct(f.req(PREPARER), runId, {
      intentId: 'intent-headroom-base-02',
      kind: 'OFF_CYCLE',
      deltaNet: '0.00',
    });
    const approved = new Prisma.Decimal(base.headroom.approvedNet);
    const committed = new Prisma.Decimal(base.headroom.committed);

    await expect(f.corrections.correct(f.req(PREPARER), runId, {
        intentId: 'intent-headroom-below-01',
        kind: 'LATE_RETURN',
        deltaNet: committed.minus(approved).minus('0.01').toString(),
      }),
    ).rejects.toThrow(UnprocessableEntityException);

    const atCommitted = await f.corrections.correct(f.req(PREPARER), runId, {
      intentId: 'intent-headroom-exact-01',
      kind: 'LATE_RETURN',
      deltaNet: committed.minus(approved).toString(),
    });
    expect(atCommitted.headroom.remaining).toBe('0.00');
    expect(atCommitted.headroom.committed).toBe(base.headroom.committed);
  });
});
