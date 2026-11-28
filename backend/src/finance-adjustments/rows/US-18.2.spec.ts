import { FinanceCorrectionsService } from '../finance-corrections.service';
import { FinanceCorrectionsReadService } from '../finance-corrections-read.service';
import {
  APPROVER,
  CORRECTION,
  INTENT_2,
  PREPARER,
  SETTLEMENT,
  principal,
} from './row-fixtures';
import {
  approvedAggregate,
  correctionPrisma,
  correctionRow,
  prepareDto,
} from './correction-fixtures';

describe('US-18.2 append a balanced correction that preserves prior ledger facts', () => {
  it('two corrections prepared on the same base: only the first can be approved', async () => {
    const prisma = correctionPrisma([]);
    prisma.ledger_corrections.findFirst.mockResolvedValue(
      correctionRow({ base_version: 0 }),
    );
    prisma.ledger_correction_decisions.create.mockResolvedValue({
      id: 'd',
      request_digest: 'x',
    });
    const svc = new FinanceCorrectionsService(prisma as never);
    await svc.decide(principal({ actorId: APPROVER }), CORRECTION, {
      intent_id: INTENT_2,
      decision: 'approved',
    });
    prisma.ledger_corrections.aggregate.mockResolvedValue(
      approvedAggregate([10000n]),
    );
    await expect(
      svc.decide(principal({ actorId: APPROVER }), CORRECTION, {
        intent_id: '15151515-1515-4151-8151-151515151515',
        decision: 'approved',
      }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('a lost response retried under the same intent does not append twice', async () => {
    const prisma = correctionPrisma();
    const { semanticDigest } =
      await import('../finance-adjustments-intent.helper');
    prisma.ledger_corrections.findFirst.mockResolvedValue(
      correctionRow({
        request_digest: semanticDigest(principal(), prepareDto()),
      }),
    );
    const res = await new FinanceCorrectionsService(prisma as never).prepare(
      principal(),
      prepareDto(),
    );
    expect(res.replayed).toBe(true);
    expect(prisma.ledger_corrections.create).not.toHaveBeenCalled();
  });
});

describe('US-18.2 a distinct approver finds, opens and decides a pending correction', () => {
  function approverPrisma(approved: bigint[] = []) {
    const prisma = correctionPrisma(approved);
    prisma.ledger_settlements.findFirst.mockResolvedValue({
      id: SETTLEMENT,
      amount_minor: 150000n,
      currency: 'KES',
    });
    return prisma;
  }

  it('the approver sees the pending correction prepared by someone else and may decide it', async () => {
    const prisma = approverPrisma();
    // Once: the list page. Later headroom reads see no approved corrections.
    prisma.ledger_corrections.findMany.mockResolvedValueOnce([correctionRow()]);
    const reads = new FinanceCorrectionsReadService(prisma as never);
    const page = await reads.list(principal({ actorId: APPROVER }), {
      status: 'pending_approval',
    });
    expect(page.items).toEqual([
      expect.objectContaining({
        id: CORRECTION,
        state: 'pending_approval',
        prepared_by: PREPARER,
        caller_is_preparer: false,
      }),
    ]);
    expect(page.items[0].money.currency).toBe('KES');

    prisma.ledger_corrections.findFirst.mockResolvedValue(correctionRow());
    const detail = await reads.get(
      principal({ actorId: APPROVER }),
      CORRECTION,
    );
    expect(detail).toMatchObject({
      reason: 'overpaid',
      evidence_ref: 'ev-1',
      base_version: 0,
      source_version: 0,
    });
    expect(detail.source_remaining).toEqual({
      amount: '1500.00',
      amount_minor: '150000',
      currency: 'KES',
      exponent: 2,
    });

    prisma.ledger_correction_decisions.create.mockResolvedValue({
      id: 'd',
      request_digest: 'x',
    });
    const decided = await new FinanceCorrectionsService(prisma as never).decide(
      principal({ actorId: APPROVER }),
      CORRECTION,
      {
        intent_id: INTENT_2,
        decision: 'approved',
      },
    );
    expect(decided.prepared_by).toBe(PREPARER);
    expect(prisma.ledger_settlements.updateMany).not.toHaveBeenCalled();
  });

  it('the preparer reading their own correction is told they cannot decide it', async () => {
    const prisma = approverPrisma();
    prisma.ledger_corrections.findFirst.mockResolvedValue(correctionRow());
    const detail = await new FinanceCorrectionsReadService(prisma as never).get(
      principal({ actorId: PREPARER }),
      CORRECTION,
    );
    expect(detail.caller_is_preparer).toBe(true);
    await expect(
      new FinanceCorrectionsService(prisma as never).decide(
        principal({ actorId: PREPARER }),
        CORRECTION,
        {
          intent_id: INTENT_2,
          decision: 'approved',
        },
      ),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('shows a stale base before deciding when another correction was approved since', async () => {
    const prisma = approverPrisma([5000n]);
    prisma.ledger_corrections.findFirst.mockResolvedValue(
      correctionRow({ base_version: 0 }),
    );
    const detail = await new FinanceCorrectionsReadService(prisma as never).get(
      principal({ actorId: APPROVER }),
      CORRECTION,
    );
    expect(detail.source_version).toBe(1);
    expect(detail.base_version).toBe(0);
    expect(detail.source_remaining.amount_minor).toBe('145000');
  });

  it('a decided correction shows its decision fact and appended entries; the list filter excludes it from pending', async () => {
    const prisma = approverPrisma();
    const decidedAt = new Date('2026-11-11T09:00:00.000Z');
    prisma.ledger_corrections.findFirst.mockResolvedValue(
      correctionRow({
        decision: {
          decision: 'approved',
          decided_by: APPROVER,
          note: 'ok',
          created_at: decidedAt,
        },
      }),
    );
    const detail = await new FinanceCorrectionsReadService(prisma as never).get(
      principal({ actorId: APPROVER }),
      CORRECTION,
    );
    expect(detail).toMatchObject({
      state: 'approved',
      decided_by: APPROVER,
      decision_note: 'ok',
      decided_at: decidedAt.toISOString(),
    });
    expect(
      detail.entries.reduce((acc, e) => acc + BigInt(e.amount_minor), 0n),
    ).toBe(0n);

    await new FinanceCorrectionsReadService(prisma as never).list(
      principal({ actorId: APPROVER }),
      { status: 'refused' },
    );
    expect(
      prisma.ledger_corrections.findMany.mock.calls.at(-1)![0].where.decision,
    ).toEqual({ is: { decision: 'refused' } });
  });
});
