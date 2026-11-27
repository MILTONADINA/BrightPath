import { Prisma } from '@prisma/client';
import { reserveSubscriptionCollectionInTransaction } from './subscription-collection-reservation.helper';

const TENANT = '22222222-2222-4222-8222-222222222222';
const INVOICE = '11111111-1111-4111-8111-111111111111';
const PAYMENT = '33333333-3333-4333-8333-333333333333';

function queuedTx(results: unknown[]) {
  let cursor = 0;
  const raw = jest.fn((query: Prisma.Sql) => {
    if (cursor >= results.length) {
      throw new Error(`Unexpected query: ${query.strings.join(' ')}`);
    }
    return Promise.resolve(results[cursor++]);
  });
  return {
    tx: { $queryRaw: raw } as unknown as Prisma.TransactionClient,
    raw,
    consumed: () => cursor,
  };
}

describe('subscription collection reservation', () => {
  it('reserves the exact outstanding KES amount for M-Pesa under tenant locks', async () => {
    const fake = queuedTx([
      [{ total_amount: '500.00', currency: 'kes', status: 'pending' }],
      [{ present: false }],
      [{ amount: '100.00' }],
      [],
      [
        {
          id: PAYMENT,
          payment_reference: `mpesa-reservation:${PAYMENT}`,
          payment_method: 'mpesa',
          amount: '400.00',
          currency: 'KES',
        },
      ],
    ]);

    await expect(
      reserveSubscriptionCollectionInTransaction(
        fake.tx,
        { tenant_id: TENANT, invoice_id: INVOICE },
        'mpesa',
      ),
    ).resolves.toEqual({
      outcome: 'reserved',
      payment_id: PAYMENT,
      payment_reference: `mpesa-reservation:${PAYMENT}`,
      reservation_key: PAYMENT,
      amount: '400.00',
      currency: 'KES',
    });
    const sql = fake.raw.mock.calls
      .map(([query]) => (query as Prisma.Sql).strings.join('?'))
      .join('\n');
    expect(sql).toContain('pg_advisory_xact_lock');
    expect(sql).toContain('FOR UPDATE');
    expect(sql).toContain('payment.tenant_id =');
  });

  it('scopes invoice existence to the authenticated tenant', async () => {
    const fake = queuedTx([[]]);
    await expect(
      reserveSubscriptionCollectionInTransaction(
        fake.tx,
        { tenant_id: TENANT, invoice_id: INVOICE },
        'mpesa',
      ),
    ).resolves.toEqual({ outcome: 'not_found' });
    const query = fake.raw.mock.calls[0][0] as Prisma.Sql;
    expect(query.values).toContain(TENANT);
    expect(query.values).toContain(INVOICE);
    expect(fake.consumed()).toBe(1);
  });

  it.each([
    ['USD', '500.00', 'currency_not_supported'],
    ['KES', '500.25', 'whole_unit_required'],
  ])(
    'rejects provider-incompatible %s %s before creating a reservation',
    async (currency, total, outcome) => {
      const fake = queuedTx([
        [{ total_amount: total, currency, status: 'pending' }],
        [{ present: false }],
        [{ amount: '0.00' }],
      ]);
      await expect(
        reserveSubscriptionCollectionInTransaction(
          fake.tx,
          { tenant_id: TENANT, invoice_id: INVOICE },
          'mpesa',
        ),
      ).resolves.toEqual({ outcome });
      expect(fake.consumed()).toBe(3);
    },
  );

  it('blocks M-Pesa when any provider already owns the pending invoice slot', async () => {
    const fake = queuedTx([
      [{ total_amount: '500.00', currency: 'KES', status: 'pending' }],
      [{ present: false }],
      [{ amount: '0.00' }],
      [
        {
          id: PAYMENT,
          payment_reference: 'pi_existing',
          payment_method: 'card',
          amount: '500.00',
          currency: 'KES',
        },
      ],
    ]);
    await expect(
      reserveSubscriptionCollectionInTransaction(
        fake.tx,
        { tenant_id: TENANT, invoice_id: INVOICE },
        'mpesa',
      ),
    ).resolves.toEqual({ outcome: 'in_progress' });
    expect(fake.consumed()).toBe(4);
  });
});
