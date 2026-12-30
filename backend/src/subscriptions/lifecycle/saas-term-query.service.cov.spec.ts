import { SaasTermQueryService } from './saas-term-query.service';
import * as store from './saas-lifecycle-store.helper';

const term = (n: number) => ({
  id: `term-${n}`,
  term_no: n,
  starts_at: new Date('2026-01-01T00:00:00Z'),
  ends_at: new Date('2026-02-01T00:00:00Z'),
  plan_version_id: 'pv',
  price_version_id: 'prv',
  currency: 'USD',
  amount: '10',
  status: 'ACTIVE',
  source: 'RENEWAL',
});

describe('SaasTermQueryService.listTerms', () => {
  const build = (rows: unknown[]) => {
    const findMany = jest.fn().mockResolvedValue(rows);
    const prisma = {
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb({})),
      subscription_terms: { findMany },
    };
    jest
      .spyOn(store, 'loadSubscriptionById')
      .mockResolvedValue({ id: 'sub-1', tenant_id: 'ten-1' } as never);
    return { svc: new SaasTermQueryService(prisma as never), findMany };
  };

  afterEach(() => jest.restoreAllMocks());

  it('scopes by tenant and subscription and returns a next cursor when more rows exist', async () => {
    const { svc, findMany } = build([term(1), term(2), term(3)]);
    const out = await svc.listTerms('sub-1', 2, 0);
    expect(findMany).toHaveBeenCalledWith({
      where: {
        tenant_id: 'ten-1',
        subscription_id: 'sub-1',
        term_no: { gt: 0 },
      },
      orderBy: { term_no: 'asc' },
      take: 3,
    });
    expect(out.data).toHaveLength(2);
    expect(out.data[0].amount).toBe('10.000000');
    expect(out.next_cursor).toBe(2);
  });

  it('clamps the page size and returns null cursor on last page (defaults)', async () => {
    const { svc, findMany } = build([term(1)]);
    const out = await svc.listTerms('sub-1');
    expect(findMany.mock.calls[0][0].take).toBe(26);
    expect(out.next_cursor).toBeNull();
    await svc.listTerms('sub-1', 5000, 3);
    expect(findMany.mock.calls[1][0].take).toBe(101);
    await svc.listTerms('sub-1', -4, 3);
    expect(findMany.mock.calls[2][0].take).toBe(2);
  });
});
