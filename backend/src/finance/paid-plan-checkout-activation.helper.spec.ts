import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { activatePaidPlanCheckoutInTransaction } from './paid-plan-checkout-activation.helper';

const TENANT_ID = '11111111-1111-4111-8111-111111111111';
const PLAN_ID = '22222222-2222-4222-8222-222222222222';

function checkout(quotedAmount: unknown) {
  return [
    {
      checkout_kind: 'plan_upgrade_v1',
      target_plan_id: PLAN_ID,
      billing_cycle: 'monthly',
      quoted_amount_cents: quotedAmount,
    },
  ];
}

function transaction(...results: unknown[][]) {
  const queryRaw = jest.fn();
  for (const result of results) queryRaw.mockResolvedValueOnce(result);
  return {
    queryRaw,
    tx: { $queryRaw: queryRaw } as unknown as Prisma.TransactionClient,
  };
}

describe('activatePaidPlanCheckoutInTransaction', () => {
  it('accepts a positive safe integer minor-unit quote and activates its plan', async () => {
    const { tx, queryRaw } = transaction(
      [{ id: PLAN_ID }],
      [{ tenant_id: TENANT_ID }],
    );

    await expect(
      activatePaidPlanCheckoutInTransaction(
        tx,
        TENANT_ID,
        '1250.50',
        checkout(125_050),
      ),
    ).resolves.toBe(true);

    expect(queryRaw).toHaveBeenCalledTimes(2);
  });

  it.each([125_050.5, Number.MAX_SAFE_INTEGER + 1, 0, -1, '125050'])(
    'rejects a quote that is not a positive safe integer minor-unit value: %p',
    async (quotedAmount) => {
      const { tx, queryRaw } = transaction();

      await expect(
        activatePaidPlanCheckoutInTransaction(
          tx,
          TENANT_ID,
          '1250.50',
          checkout(quotedAmount),
        ),
      ).rejects.toThrow(ConflictException);

      expect(queryRaw).not.toHaveBeenCalled();
    },
  );

  it('compares the validated minor units to the invoice without float coercion', async () => {
    const { tx, queryRaw } = transaction();

    await expect(
      activatePaidPlanCheckoutInTransaction(
        tx,
        TENANT_ID,
        '1250.51',
        checkout(125_050),
      ),
    ).rejects.toThrow('Paid plan checkout quote does not match invoice');

    expect(queryRaw).not.toHaveBeenCalled();
  });
});
