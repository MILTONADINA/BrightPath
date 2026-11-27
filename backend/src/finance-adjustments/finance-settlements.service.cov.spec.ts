import { ErrorCode } from '../common/errors/error-codes';
import * as headroom from './finance-corrections-headroom.helper';
import { FinanceSettlementsService } from './finance-settlements.service';
import { SETTLEMENT_NAMESPACE } from './dto/finance-adjustments-settlement.dto';

const P = {
  tenantId: 'ten-1',
  organizationId: 'org-1',
  actorId: 'a',
  operationId: 'op',
};
const LEAF = { tenant_id: 'ten-1', organization_id: 'org-1' };

const row = {
  id: 's1',
  kind: 'cash',
  reference_namespace: 'ns',
  reference: 'r',
  student_id: 'stu',
  payer_ref: 'pay',
  captured_on: new Date('2026-05-04T00:00:00Z'),
  amount_minor: 2500n,
  currency: 'USD',
  proposed_obligation_id: null,
  intent_id: 'i1',
  created_at: new Date('2026-05-05T10:00:00Z'),
};

describe('FinanceSettlementsService edges', () => {
  afterEach(() => jest.restoreAllMocks());
  const build = (found: unknown) => {
    // No collection-ledger projection: a pre-FR-022 fact stays wholly unapplied.
    const prisma = {
      ledger_settlements: { findFirst: jest.fn().mockResolvedValue(found) },
      collection_settlements: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    return { prisma, svc: new FinanceSettlementsService(prisma as never) };
  };

  it('refuses a reference namespace that does not belong to the settlement kind', async () => {
    const { prisma, svc } = build(null);
    const kind = Object.keys(SETTLEMENT_NAMESPACE)[0];
    await expect(
      svc.record(
        P as never,
        {
          kind,
          reference_namespace: 'wrong',
          amount: '1.00',
          currency: 'USD',
          intent_id: 'i',
        } as never,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_PROVENANCE_REQUIRED });
    expect(prisma.ledger_settlements.findFirst).not.toHaveBeenCalled();
  });

  it('refuses a zero amount', async () => {
    const { prisma, svc } = build(null);
    const kind = Object.keys(
      SETTLEMENT_NAMESPACE,
    )[0] as keyof typeof SETTLEMENT_NAMESPACE;
    await expect(
      svc.record(
        P as never,
        {
          kind,
          reference_namespace: SETTLEMENT_NAMESPACE[kind],
          amount: '0.00',
          currency: 'USD',
          intent_id: 'i',
        } as never,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_AMOUNT_NOT_REPRESENTABLE,
    });
    expect(prisma.ledger_settlements.findFirst).not.toHaveBeenCalled();
  });

  it('get returns the scoped settlement with the full value unallocated when it has no collection-ledger projection', async () => {
    const { prisma, svc } = build(row);
    const out = await svc.get(P as never, 's1');
    expect(prisma.ledger_settlements.findFirst).toHaveBeenCalledWith({
      where: { id: 's1', ...LEAF },
    });
    expect(prisma.collection_settlements.findFirst).toHaveBeenCalledWith({
      where: { id: 's1', ...LEAF },
      select: { id: true },
    });
    expect(out).toEqual(
      expect.objectContaining({
        id: 's1',
        captured_on: '2026-05-04',
        replayed: false,
      }),
    );
    expect(out.unallocated.amount_minor).toBe('2500');
    expect(out.money.currency).toBe('USD');
  });

  it('get and headroom hide a settlement outside the leaf', async () => {
    const { svc } = build(null);
    await expect(svc.get(P as never, 'x')).rejects.toMatchObject({
      code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
    });
    await expect(svc.headroom(P as never, 'x')).rejects.toMatchObject({
      code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
    });
  });

  it('headroom reports the exact remaining value after approved corrections', async () => {
    const { prisma, svc } = build({
      id: 's1',
      amount_minor: 2500n,
      currency: 'USD',
    });
    const spy = jest
      .spyOn(headroom, 'settlementHeadroom')
      .mockResolvedValue({ remaining: 1000n, version: 1 });
    const out = await svc.headroom(P as never, 's1');
    expect(prisma.ledger_settlements.findFirst).toHaveBeenCalledWith({
      where: { id: 's1', ...LEAF },
      select: { id: true, amount_minor: true, currency: true },
    });
    expect(spy).toHaveBeenCalledWith(
      prisma,
      P,
      expect.objectContaining({ id: 's1' }),
    );
    expect(out.amount_minor).toBe('1000');
  });
});
