import { FinanceCorrectionsService } from '../finance-corrections.service';
import { APPROVER, CORRECTION, INTENT_2, principal } from './row-fixtures';
import {
  correctionPrisma,
  correctionRow,
  prepareDto,
  settlementLockCall,
} from './correction-fixtures';

describe('FR-011 distinct transitions on one shared, locked headroom with separation of duties', () => {
  it('locks the source row with tenant and leaf predicates before comparing headroom', async () => {
    const prisma = correctionPrisma();
    prisma.ledger_corrections.create.mockResolvedValue(correctionRow());
    await new FinanceCorrectionsService(prisma as never).prepare(
      principal(),
      prepareDto(),
    );
    const lock = settlementLockCall(prisma);
    // The tenant finance writer lock precedes the row lock (one headroom with F19).
    expect(prisma.$queryRaw.mock.calls.indexOf(lock)).toBeGreaterThan(0);
    const sql = (lock[0] as string[]).join('?');
    expect(sql).toMatch(/FOR UPDATE/);
    expect(sql).toMatch(/tenant_id = \?::uuid/);
    expect(sql).toMatch(/organization_id = \?::uuid/);
  });

  it('refund, credit and reversal draw from one headroom: an over-draw is refused', async () => {
    const prisma = correctionPrisma([100000n, 40000n]);
    const svc = new FinanceCorrectionsService(prisma as never);
    await expect(
      svc.prepare(
        principal(),
        prepareDto({ kind: 'credit', amount: '200.00', base_version: 2 }),
      ),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('the preparer cannot approve their own correction', async () => {
    const prisma = correctionPrisma();
    prisma.ledger_corrections.findFirst.mockResolvedValue(correctionRow());
    const svc = new FinanceCorrectionsService(prisma as never);
    await expect(
      svc.decide(principal(), CORRECTION, {
        intent_id: INTENT_2,
        decision: 'approved',
      }),
    ).rejects.toMatchObject({ status: 403 });
    expect(prisma.ledger_correction_decisions.create).not.toHaveBeenCalled();
  });

  it('a distinct approver records an appended decision', async () => {
    const prisma = correctionPrisma();
    prisma.ledger_corrections.findFirst.mockResolvedValue(correctionRow());
    prisma.ledger_correction_decisions.create.mockResolvedValue({
      id: 'd',
      request_digest: 'x',
    });
    const svc = new FinanceCorrectionsService(prisma as never);
    await svc.decide(principal({ actorId: APPROVER }), CORRECTION, {
      intent_id: INTENT_2,
      decision: 'approved',
    });
    expect(prisma.ledger_correction_decisions.create).toHaveBeenCalledTimes(1);
    expect(prisma.ledger_corrections.create).not.toHaveBeenCalled();
  });
});
