import { FinanceCorrectionsService } from '../finance-corrections.service';
import { APPROVER, CORRECTION, INTENT_2, principal } from './row-fixtures';
import { correctionPrisma, correctionRow, prepareDto } from './correction-fixtures';

describe('US-18.2 append a balanced correction that preserves prior ledger facts', () => {
  it('two corrections prepared on the same base: only the first can be approved', async () => {
    const prisma = correctionPrisma([]);
    prisma.ledger_corrections.findFirst.mockResolvedValue(correctionRow({ base_version: 0 }));
    prisma.ledger_correction_decisions.create.mockResolvedValue({ id: 'd', request_digest: 'x' });
    const svc = new FinanceCorrectionsService(prisma as never);
    await svc.decide(principal({ actorId: APPROVER }), CORRECTION, { intent_id: INTENT_2, decision: 'approved' });
    prisma.ledger_corrections.findMany.mockResolvedValue([{ amount_minor: 10000n }]);
    await expect(
      svc.decide(principal({ actorId: APPROVER }), CORRECTION, { intent_id: '15151515-1515-4151-8151-151515151515', decision: 'approved' }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('a lost response retried under the same intent does not append twice', async () => {
    const prisma = correctionPrisma();
    const { semanticDigest } = await import('../finance-adjustments-intent.helper');
    prisma.ledger_corrections.findFirst.mockResolvedValue(correctionRow({ request_digest: semanticDigest(principal(), prepareDto()) }));
    const res = await new FinanceCorrectionsService(prisma as never).prepare(principal(), prepareDto());
    expect(res.replayed).toBe(true);
    expect(prisma.ledger_corrections.create).not.toHaveBeenCalled();
  });
});
