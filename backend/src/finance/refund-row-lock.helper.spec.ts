import { NotFoundException } from '@nestjs/common';
import { lockRefundRow } from './refund-row-lock.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const REFUND = '22222222-2222-4222-8222-222222222222';
const PAYMENT = '33333333-3333-4333-8333-333333333333';
const SCHOOL = '44444444-4444-4444-8444-444444444444';

const cleanPaymentProof = {
  poisoned_invoice_relation: false,
  poisoned_payment_relation: false,
};

describe('exact refund row lock', () => {
  it('locks the base refund and proves its payment and identity in one client', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValueOnce([{ locked: null }])
      .mockResolvedValueOnce([{ id: REFUND, payment_id: PAYMENT }])
      .mockResolvedValueOnce([{ payments: 1n }])
      .mockResolvedValueOnce([cleanPaymentProof])
      .mockResolvedValueOnce([{ poisoned: false }]);
    const tx = { $queryRaw: queryRaw } as never;

    await lockRefundRow(tx, REFUND, TENANT, {
      tenantWide: false,
      organizationIds: [SCHOOL],
    });

    expect(queryRaw).toHaveBeenCalledTimes(5);
    expect(queryRaw.mock.calls[0][0].sql).toContain('pg_advisory_xact_lock');
    expect(queryRaw.mock.calls[1][0].sql).toContain('FOR UPDATE OF r');
    expect(queryRaw.mock.calls[1][0].values).toEqual(
      expect.arrayContaining([REFUND, TENANT, SCHOOL]),
    );
    expect(queryRaw.mock.calls[2][0].values).toEqual(
      expect.arrayContaining([PAYMENT, TENANT]),
    );
    expect(queryRaw.mock.calls[4][0].values).toEqual(
      expect.arrayContaining([REFUND, TENANT, SCHOOL]),
    );
  });

  it('distinguishes an absent, deleted, or out-of-scope base refund from poison', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValueOnce([{ locked: null }])
      .mockResolvedValueOnce([]);

    await expect(
      lockRefundRow({ $queryRaw: queryRaw } as never, REFUND, TENANT),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(queryRaw).toHaveBeenCalledTimes(2);
  });

  it('classifies a missing source payment as corrupt refund relations', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValueOnce([{ locked: null }])
      .mockResolvedValueOnce([{ id: REFUND, payment_id: PAYMENT }])
      .mockResolvedValueOnce([]);

    await expect(
      lockRefundRow({ $queryRaw: queryRaw } as never, REFUND, TENANT),
    ).rejects.toThrow(/relation ownership could not be established/);
    expect(queryRaw).toHaveBeenCalledTimes(3);
  });

  it.each(['guardian link', 'direct invoice', 'invoice allocation'])(
    'rejects deep same-tenant payment poison in the %s graph',
    async () => {
      const queryRaw = jest
        .fn()
        .mockResolvedValueOnce([{ locked: null }])
        .mockResolvedValueOnce([{ id: REFUND, payment_id: PAYMENT }])
        .mockResolvedValueOnce([{ payments: 1n }])
        .mockResolvedValueOnce([
          {
            poisoned_invoice_relation: false,
            poisoned_payment_relation: true,
          },
        ]);

      await expect(
        lockRefundRow({ $queryRaw: queryRaw } as never, REFUND, TENANT),
      ).rejects.toThrow(/relation ownership could not be established/);
      expect(queryRaw).toHaveBeenCalledTimes(4);
    },
  );

  it('rejects a same-tenant refund/payment student mismatch after both locks', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValueOnce([{ locked: null }])
      .mockResolvedValueOnce([{ id: REFUND, payment_id: PAYMENT }])
      .mockResolvedValueOnce([{ payments: 1n }])
      .mockResolvedValueOnce([cleanPaymentProof])
      .mockResolvedValueOnce([{ poisoned: true }]);

    await expect(
      lockRefundRow({ $queryRaw: queryRaw } as never, REFUND, TENANT),
    ).rejects.toThrow(/relation ownership could not be established/);
    expect(queryRaw).toHaveBeenCalledTimes(5);
  });
});
