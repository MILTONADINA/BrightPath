import { FinanceCorrectionsService } from '../finance-corrections.service';
import { balancedEntries } from '../finance-corrections-headroom.helper';
import { APPROVER, CORRECTION, INTENT_2, principal } from './row-fixtures';
import { correctionPrisma, correctionRow, prepareDto } from './correction-fixtures';

describe('FR-019 one authorized, balanced correction that preserves prior facts', () => {
  it('entries are balanced (sum to zero)', () => {
    const sum = balancedEntries('refund', 1234n).reduce((acc, e) => acc + BigInt(e.amount_minor), 0n);
    expect(sum).toBe(0n);
  });

  it('refuses a stale base at preparation', async () => {
    const prisma = correctionPrisma([1000n]);
    await expect(
      new FinanceCorrectionsService(prisma as never).prepare(principal(), prepareDto({ base_version: 0 })),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('refuses a stale base at approval when another correction landed first', async () => {
    const prisma = correctionPrisma([5000n]);
    prisma.ledger_corrections.findFirst.mockResolvedValue(correctionRow({ base_version: 0 }));
    await expect(
      new FinanceCorrectionsService(prisma as never).decide(principal({ actorId: APPROVER }), CORRECTION, {
        intent_id: INTENT_2,
        decision: 'approved',
      }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('refuses a wrong currency', async () => {
    const prisma = correctionPrisma();
    await expect(
      new FinanceCorrectionsService(prisma as never).prepare(principal(), prepareDto({ currency: 'UGX', amount: '100' })),
    ).rejects.toMatchObject({ status: 422 });
  });

  it('appends a linked row and never edits the source settlement', async () => {
    const prisma = correctionPrisma();
    prisma.ledger_corrections.create.mockResolvedValue(correctionRow());
    const res = await new FinanceCorrectionsService(prisma as never).prepare(principal(), prepareDto());
    expect(res.state).toBe('pending_approval');
    expect(prisma.ledger_settlements.updateMany).not.toHaveBeenCalled();
    expect(prisma.ledger_corrections.create.mock.calls[0][0].data).toMatchObject({ source_id: res.source_id, reason: 'overpaid' });
  });
});
