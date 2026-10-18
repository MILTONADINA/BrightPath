import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { lockAndAssertPaymentPlanRelations } from './finance-exact-payment-plan-guard.helper';
import { resolveFinanceTenant } from './finance-tenant-context.helper';
import {
  addInstallmentReversalMarker,
  hasInstallmentReversalMarker,
  lockLinkedInstallment,
  readInstallmentReversalMarker,
  restoreLinkedInstallment,
  reverseLinkedInstallment,
  removeInstallmentReversalMarker,
  type LockedLinkedInstallment,
} from './payment-installment-reversal.helper';

jest.mock('./finance-exact-payment-plan-guard.helper', () => ({
  lockAndAssertPaymentPlanRelations: jest.fn(),
}));

const linked = {
  installment: {
    id: 'installment-1',
    payment_plan_id: 'plan-1',
    amount: new Prisma.Decimal('25.00'),
    paid_amount: new Prisma.Decimal('25.00'),
    status: 'paid',
    paid_date: new Date('2026-08-31'),
    payment_id: 'payment-1',
  },
  plan: {
    id: 'plan-1',
    status: 'active',
    invoice_id: 'invoice-1',
    student_id: 'student-1',
    currency: 'KES',
    organization_id: null,
  },
} satisfies LockedLinkedInstallment;

function makeTx() {
  return {
    payment_installments: {
      findFirst: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
    },
    payment_plans: { updateMany: jest.fn() },
  } as unknown as Prisma.TransactionClient;
}

function installment(
  overrides: Partial<LockedLinkedInstallment['installment']> = {},
) {
  return { ...linked.installment, ...overrides };
}

const planGuard = lockAndAssertPaymentPlanRelations as jest.Mock;
const TENANT = 'tenant-1';
const PAYMENT = 'payment-1';
const PAYMENT_DATE = new Date('2026-08-31T00:00:00.000Z');

describe('payment-installment reversal identity', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    planGuard.mockResolvedValue(linked.plan);
  });

  it('stores an exact server-owned restore marker without discarding metadata', () => {
    const metadata = addInstallmentReversalMarker(
      { source: 'correction' },
      linked,
    );
    expect(hasInstallmentReversalMarker(metadata)).toBe(true);
    expect(readInstallmentReversalMarker(metadata)).toEqual({
      installment_id: 'installment-1',
      plan_id: 'plan-1',
      amount: '25.00',
      currency: 'KES',
    });
    expect(metadata.source).toBe('correction');
  });

  it('removes only the restore marker on re-credit', () => {
    const cleared = removeInstallmentReversalMarker(
      addInstallmentReversalMarker({ source: 'correction' }, linked),
    );
    expect(cleared).toEqual({ source: 'correction' });
    expect(hasInstallmentReversalMarker(cleared)).toBe(false);
  });

  it('drops a non-object metadata value instead of manufacturing restore metadata', () => {
    expect(removeInstallmentReversalMarker(undefined)).toBeUndefined();
  });

  it('honors a trusted tenant snapshot and rejects a blank snapshot', async () => {
    const profiles = { findUnique: jest.fn() };
    await expect(
      resolveFinanceTenant({ profiles }, 'user-1', ' tenant-1 '),
    ).resolves.toBe(' tenant-1 ');
    await expect(
      resolveFinanceTenant({ profiles }, 'user-1', '   '),
    ).resolves.toBeNull();
    expect(profiles.findUnique).not.toHaveBeenCalled();
  });

  it('falls back to the profile tenant when no trusted snapshot is supplied', async () => {
    const profiles = {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-2' }),
    };
    await expect(resolveFinanceTenant({ profiles }, 'user-2')).resolves.toBe(
      'tenant-2',
    );
    expect(profiles.findUnique).toHaveBeenCalledWith({
      where: { id: 'user-2' },
      select: { tenant_id: true },
    });
  });

  it('returns null when the profile has no tenant', async () => {
    const profiles = {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: null }),
    };
    await expect(
      resolveFinanceTenant({ profiles }, 'user-3'),
    ).resolves.toBeNull();
  });

  it('treats malformed markers as present but unreadable', () => {
    const metadata = {
      payment_installment_reversal: { installment_id: 'only-id' },
    };
    expect(hasInstallmentReversalMarker(metadata)).toBe(true);
    expect(readInstallmentReversalMarker(metadata)).toBeNull();
  });

  it('returns no marker for non-object metadata or a null marker value', () => {
    expect(readInstallmentReversalMarker(undefined)).toBeNull();
    expect(
      readInstallmentReversalMarker({ payment_installment_reversal: null }),
    ).toBeNull();
    expect(hasInstallmentReversalMarker(null)).toBe(false);
  });

  it('returns no relation when the transaction has no installment delegate', async () => {
    await expect(
      lockLinkedInstallment({} as Prisma.TransactionClient, TENANT, PAYMENT),
    ).resolves.toBeNull();
  });

  it('returns no relation when the installment row is absent', async () => {
    const tx = makeTx();
    (tx.payment_installments!.findFirst as jest.Mock).mockResolvedValue(null);

    await expect(
      lockLinkedInstallment(tx, TENANT, PAYMENT),
    ).resolves.toBeNull();
    expect(planGuard).not.toHaveBeenCalled();
  });

  it('locks the payment-linked installment and its plan', async () => {
    const tx = makeTx();
    (tx.payment_installments!.findFirst as jest.Mock).mockResolvedValue(
      linked.installment,
    );

    await expect(lockLinkedInstallment(tx, TENANT, PAYMENT)).resolves.toEqual(
      linked,
    );
    expect(planGuard).toHaveBeenCalledWith(tx, {
      tenantId: TENANT,
      planId: linked.installment.payment_plan_id,
      context: 'Payment installment correction',
      actorScope: undefined,
    });
    expect(tx.payment_installments!.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          OR: [{ payment_id: PAYMENT }, { id: PAYMENT }],
        }),
      }),
    );
  });

  it('uses the server-owned marker identity and accepts normalized currency', async () => {
    const tx = makeTx();
    const marker = addInstallmentReversalMarker({}, linked);
    (tx.payment_installments!.findFirst as jest.Mock).mockResolvedValue(
      linked.installment,
    );
    planGuard.mockResolvedValue({ ...linked.plan, currency: ' kes ' });

    await expect(
      lockLinkedInstallment(tx, TENANT, 'different-payment', undefined, marker),
    ).resolves.toEqual({
      installment: linked.installment,
      plan: { ...linked.plan, currency: ' kes ' },
    });
    expect(tx.payment_installments!.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ OR: [{ id: linked.installment.id }] }),
      }),
    );
  });

  it.each([
    ['amount', { amount: '24.00' }],
    ['installment id', { installment_id: 'other-installment' }],
    ['plan id', { plan_id: 'other-plan' }],
    ['currency', { currency: 'UGX' }],
  ])('rejects a marker with a mismatched %s', async (_label, change) => {
    const tx = makeTx();
    (tx.payment_installments!.findFirst as jest.Mock).mockResolvedValue(
      linked.installment,
    );
    const marker = {
      payment_installment_reversal: {
        installment_id: linked.installment.id,
        plan_id: linked.plan.id,
        amount: '25.00',
        currency: linked.plan.currency,
        ...change,
      },
    };

    await expect(
      lockLinkedInstallment(tx, TENANT, PAYMENT, undefined, marker),
    ).rejects.toThrow('reversal marker no longer matches');
  });

  it('fails closed when a marker amount cannot be parsed', async () => {
    const tx = makeTx();
    (tx.payment_installments!.findFirst as jest.Mock).mockResolvedValue(
      installment({ amount: 'not-money' }),
    );
    const marker = addInstallmentReversalMarker({}, linked);

    await expect(
      lockLinkedInstallment(tx, TENANT, PAYMENT, undefined, marker),
    ).rejects.toThrow('reversal marker no longer matches');
  });

  describe('reverseLinkedInstallment', () => {
    it('reverses a completed constituent and reactivates a completed plan', async () => {
      const tx = makeTx();
      (tx.payment_installments!.updateMany as jest.Mock).mockResolvedValue({
        count: 1,
      });

      await expect(
        reverseLinkedInstallment(tx, linked, TENANT, PAYMENT, '25.00'),
      ).resolves.toBeUndefined();
      expect(tx.payment_installments!.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: linked.installment.id,
            tenant_id: TENANT,
            payment_id: PAYMENT,
            status: 'paid',
          }),
          data: expect.objectContaining({
            status: 'pending',
            paid_amount: new Prisma.Decimal(0),
            payment_id: null,
            paid_date: null,
          }),
        }),
      );
      expect(tx.payment_plans!.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: linked.plan.id,
            tenant_id: TENANT,
            status: 'completed',
          }),
          data: expect.objectContaining({ status: 'active' }),
        }),
      );
    });

    it.each([
      [
        'wrong status',
        installment({ status: 'pending' }),
        '25.00',
        ConflictException,
      ],
      [
        'wrong payment',
        installment({ payment_id: 'other-payment' }),
        '25.00',
        ConflictException,
      ],
      [
        'paid amount drift',
        installment({ paid_amount: '24.00' }),
        '25.00',
        ConflictException,
      ],
      ['amount mismatch', installment(), '24.00', BadRequestException],
    ])('rejects %s before writing', async (_label, row, amount, error) => {
      const tx = makeTx();
      await expect(
        reverseLinkedInstallment(
          tx,
          { installment: row, plan: linked.plan },
          TENANT,
          PAYMENT,
          amount,
        ),
      ).rejects.toBeInstanceOf(error);
      expect(tx.payment_installments!.updateMany).not.toHaveBeenCalled();
    });

    it('rejects a lost compare-and-set reversal', async () => {
      const tx = makeTx();
      (tx.payment_installments!.updateMany as jest.Mock).mockResolvedValue({
        count: 0,
      });

      await expect(
        reverseLinkedInstallment(tx, linked, TENANT, PAYMENT, '25.00'),
      ).rejects.toThrow('changed while reversing');
      expect(tx.payment_plans!.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('restoreLinkedInstallment', () => {
    it('treats an already restored exact payment as idempotent', async () => {
      const tx = makeTx();
      await expect(
        restoreLinkedInstallment(
          tx,
          linked,
          TENANT,
          PAYMENT,
          '25.00',
          PAYMENT_DATE,
        ),
      ).resolves.toBeUndefined();
      expect(tx.payment_installments!.updateMany).not.toHaveBeenCalled();
    });

    it.each([
      [
        'claimed by another payment',
        installment({ payment_id: 'other-payment' }),
        '25.00',
        ConflictException,
      ],
      [
        'amount mismatch',
        installment({ status: 'pending', payment_id: null }),
        '24.00',
        BadRequestException,
      ],
      [
        'paid amount drift on idempotent replay',
        installment({ paid_amount: '24.00' }),
        '25.00',
        ConflictException,
      ],
    ])('rejects %s before restoring', async (_label, row, amount, error) => {
      const tx = makeTx();
      await expect(
        restoreLinkedInstallment(
          tx,
          { installment: row, plan: linked.plan },
          TENANT,
          PAYMENT,
          amount,
          PAYMENT_DATE,
        ),
      ).rejects.toBeInstanceOf(error);
      expect(tx.payment_installments!.updateMany).not.toHaveBeenCalled();
    });

    it('restores a pending constituent without completing a plan with other open installments', async () => {
      const tx = makeTx();
      (tx.payment_installments!.updateMany as jest.Mock).mockResolvedValue({
        count: 1,
      });
      (tx.payment_installments!.count as jest.Mock).mockResolvedValue(1);

      await expect(
        restoreLinkedInstallment(
          tx,
          {
            installment: installment({
              status: 'pending',
              payment_id: null,
              paid_amount: '0.00',
            }),
            plan: linked.plan,
          },
          TENANT,
          PAYMENT,
          '25.00',
          PAYMENT_DATE,
        ),
      ).resolves.toBeUndefined();
      expect(tx.payment_installments!.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ payment_plan_id: linked.plan.id }),
        }),
      );
      expect(tx.payment_plans!.updateMany).not.toHaveBeenCalled();
    });

    it('completes the plan when restoring its final open installment', async () => {
      const tx = makeTx();
      (tx.payment_installments!.updateMany as jest.Mock).mockResolvedValue({
        count: 1,
      });
      (tx.payment_installments!.count as jest.Mock).mockResolvedValue(0);

      await restoreLinkedInstallment(
        tx,
        {
          installment: installment({
            status: 'pending',
            payment_id: null,
            paid_amount: '0.00',
          }),
          plan: linked.plan,
        },
        TENANT,
        PAYMENT,
        '25.00',
        PAYMENT_DATE,
      );
      expect(tx.payment_plans!.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: { in: ['active', 'completed'] },
          }),
          data: expect.objectContaining({ status: 'completed' }),
        }),
      );
    });

    it('rejects a lost compare-and-set restore', async () => {
      const tx = makeTx();
      (tx.payment_installments!.updateMany as jest.Mock).mockResolvedValue({
        count: 0,
      });

      await expect(
        restoreLinkedInstallment(
          tx,
          {
            installment: installment({
              status: 'pending',
              payment_id: null,
              paid_amount: '0.00',
            }),
            plan: linked.plan,
          },
          TENANT,
          PAYMENT,
          '25.00',
          PAYMENT_DATE,
        ),
      ).rejects.toThrow('changed while restoring');
      expect(tx.payment_installments!.count).not.toHaveBeenCalled();
    });
  });
});
