import { makeOfferDb, offerRow } from './offer-db.fixture';

describe('makeOfferDb remaining branches', () => {
  it('sorts listed offers and misses an update when the row is absent', async () => {
    const first = offerRow({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      offer_key: 'zeta',
      version: 1,
    });
    const second = offerRow({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      offer_key: 'alpha',
      version: 2,
    });
    const { tx } = makeOfferDb([first, second]);
    const listed = await tx.commercial_offers.findMany({
      where: {
        eligible_tenant_id: first.eligible_tenant_id,
        state: 'approved',
      },
    });
    expect(listed.map((row: { offer_key: string }) => row.offer_key)).toEqual([
      'alpha',
      'zeta',
    ]);
    await expect(
      tx.commercial_offers.updateMany({
        where: {
          id: 'missing',
          state: 'approved',
          authored_by: { not: 'someone' },
        },
        data: { state: 'retired' },
      }),
    ).resolves.toEqual({ count: 0 });
    await expect(
      tx.tenant_subscription_terms.findFirst({
        where: { tenant_id: 'nope', state: { in: ['active'] } },
      }),
    ).resolves.toBeNull();
    await expect(
      tx.tenant_subscription_terms.updateMany({
        where: { id: 'missing', tenant_id: 't', state: 'active' },
        data: {},
      }),
    ).resolves.toEqual({ count: 0 });
  });
});
