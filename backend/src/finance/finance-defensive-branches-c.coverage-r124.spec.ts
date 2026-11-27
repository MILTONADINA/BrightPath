import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  resolveFeeStructureCreateOrganization,
  resolveFeeStructureUpdateOrganization,
} from './fee-structure-organization-scope.helper';
import {
  isValidChargeAmount,
  isValidMpesaCharge,
  resolveMpesaPaymentStatus,
} from './finance-gateway-invoice.helper';
import {
  pdfMoneyValue,
  schoolInvoicePdfAmounts,
  subscriptionInvoicePdfAmounts,
} from './finance-pdf-money.helper';
import {
  currencyFractionDigits,
  splitPlanInstallments,
} from './payment-plan-money.helper';
import {
  usageCounterBigInt,
  usageCounterNumber,
} from './usage-counter-value.helper';
import { assertSubscriptionPaymentWithinBalance } from './subscription-invoice-lock.helper';
import { createOrReplayBankTransfer } from './bank-transfer-idempotency.helper';
import { ConfigurePaymentGatewayDto } from './dto/configure-payment-gateway.dto';
import { FinancePaginationQueryDto } from './dto/finance-student-pagination-query.dto';
import { decimalFromUnknown } from './exact-decimal.helper';
import { sameCurrencySql } from './finance-analytics-scope.helper';
import { assertSubscriptionPaymentMethod } from './subscription-payment-method.helper';
import { exactStripeChargeAmount } from './stripe-currency-amount.helper';

describe('finance defensive helper branches C (r124 coverage)', () => {
  describe('fee-structure organization authority', () => {
    it('rejects a requested organization absent from the caller tenant', async () => {
      const prisma = {
        organizations: { findFirst: jest.fn().mockResolvedValue(null) },
      };

      await expect(
        resolveFeeStructureCreateOrganization(
          prisma as never,
          'tenant-1',
          undefined,
          'school-missing',
        ),
      ).rejects.toThrow('Organization not found');
    });

    it('requires an explicit school when a scoped admin covers several', async () => {
      const prisma = { organizations: { findFirst: jest.fn() } };

      await expect(
        resolveFeeStructureCreateOrganization(
          prisma as never,
          'tenant-1',
          {
            tenantWide: false,
            organizationIds: ['school-1', 'school-2'],
          },
          undefined,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
    });

    it('revalidates an explicitly changed update target in the tenant', async () => {
      const prisma = {
        organizations: {
          findFirst: jest.fn().mockResolvedValue({ id: 'school-2' }),
        },
      };

      await expect(
        resolveFeeStructureUpdateOrganization(
          prisma as never,
          'tenant-1',
          undefined,
          null,
          'school-2',
        ),
      ).resolves.toBe('school-2');
      expect(prisma.organizations.findFirst).toHaveBeenCalledWith({
        where: { id: 'school-2', tenant_id: 'tenant-1' },
        select: { id: true },
      });
    });
  });

  it('fails closed when charge values cannot be represented exactly', () => {
    const context = {
      studentId: 'student-1',
      organizationId: null,
      balance: new Prisma.Decimal('100.00'),
      currency: 'kes',
    };

    expect(isValidChargeAmount('not-money', context.balance)).toBe(false);
    expect(isValidMpesaCharge('not-money', context)).toBe(false);
  });

  it('hides an M-Pesa status when no route-authorized stored role survives', async () => {
    const prisma = {
      $queryRaw: jest.fn().mockResolvedValue([
        {
          poisoned_invoice_relation: false,
          poisoned_payment_relation: false,
        },
      ]),
      payments: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'payment-1',
          status: 'pending',
          receipt_number: null,
          metadata: null,
          student_id: 'student-1',
          organization_id: null,
          invoices: null,
        }),
      },
      user_roles: { findMany: jest.fn().mockResolvedValue([]) },
    };

    await expect(
      resolveMpesaPaymentStatus(
        prisma as never,
        'actor-1',
        'tenant-1',
        'checkout-1',
        [],
      ),
    ).rejects.toMatchObject({ status: 404 });
  });

  describe('PDF money corruption guards', () => {
    it('rejects an unparseable stored document amount', () => {
      expect(() => pdfMoneyValue('not-money')).toThrow(ConflictException);
    });

    it('rejects school line items that disagree with the stored subtotal', () => {
      expect(() =>
        schoolInvoicePdfAmounts({
          subtotal: '100.00',
          discount_amount: '0.00',
          total_amount: '100.00',
          amount_paid: '0.00',
          invoiceItems: [{ amount: '90.00' }],
        }),
      ).toThrow(/line items to its stored subtotal/);
    });

    it('rejects subscription line items that disagree with the subtotal', () => {
      expect(() =>
        subscriptionInvoicePdfAmounts({
          amount: '100.00',
          tax_amount: '0.00',
          total_amount: '100.00',
          line_items: [{ amount: '90.00' }],
        }),
      ).toThrow(/line items to subtotal/);
    });
  });

  it('enforces currency precision and a positive installment count', () => {
    expect(() => currencyFractionDigits('US')).toThrow(BadRequestException);
    expect(currencyFractionDigits('KWD')).toBe(3);
    expect(() => splitPlanInstallments('1.000', 'KWD', 0)).toThrow(
      /positive integer/,
    );
  });

  it('accepts exact string counters and rejects unsafe inputs', () => {
    expect(usageCounterBigInt('42')).toBe(42n);
    expect(usageCounterNumber('42')).toBe(42);
    expect(() => usageCounterBigInt(-1)).toThrow(RangeError);
    expect(() => usageCounterBigInt(Number.MAX_SAFE_INTEGER + 1)).toThrow(
      'non-negative exact integer',
    );
    expect(() =>
      usageCounterNumber((BigInt(Number.MAX_SAFE_INTEGER) + 1n).toString()),
    ).toThrow('safe response range');
  });

  it('preserves Decimal instances and treats absent subscription sums as zero', async () => {
    const groupBy = jest
      .fn()
      .mockResolvedValueOnce([
        {
          currency: 'USD',
          _sum: { amount: new Prisma.Decimal('2.00') },
        },
      ])
      // No completed rows produces no currency groups. A returned group with
      // a null sum would contradict subscription_payments.amount NOT NULL and
      // must remain a fail-closed corruption signal, not be invented as zero.
      .mockResolvedValueOnce([]);
    const tx = { subscription_payments: { groupBy } };

    await expect(
      assertSubscriptionPaymentWithinBalance(tx as never, {
        tenantId: 'tenant-1',
        invoiceId: 'invoice-1',
        total: new Prisma.Decimal('10.00'),
        amount: new Prisma.Decimal('1.00'),
        currency: 'USD',
      }),
    ).resolves.toBe('USD');
    await expect(
      assertSubscriptionPaymentWithinBalance(tx as never, {
        tenantId: 'tenant-1',
        invoiceId: 'invoice-1',
        total: new Prisma.Decimal('10.00'),
        amount: new Prisma.Decimal('1.00'),
        currency: 'USD',
      }),
    ).resolves.toBe('USD');
  });

  it.each([
    [
      'completed-payment group sum',
      [{ currency: 'USD', _sum: { amount: null } }],
      '10.00',
      '1.00',
    ],
    ['invoice total', [], null, '1.00'],
    ['requested amount', [], '10.00', null],
  ])(
    'rejects a null %s instead of inventing zero money',
    async (_field, groups, total, amount) => {
      const tx = {
        subscription_payments: {
          groupBy: jest.fn().mockResolvedValue(groups),
        },
      };
      await expect(
        assertSubscriptionPaymentWithinBalance(tx as never, {
          tenantId: 'tenant-1',
          invoiceId: 'invoice-1',
          total,
          amount,
          currency: 'USD',
        }),
      ).rejects.toThrow('contains malformed money');
    },
  );

  it('replays a matching transfer whose optional bank metadata is absent', async () => {
    const tx = {
      $queryRaw: jest.fn().mockImplementation((query) => {
        const sql = query?.strings?.join(' ') ?? '';
        if (sql.includes('locked_invoice AS MATERIALIZED')) {
          return Promise.resolve([{ invoices: 1 }]);
        }
        if (sql.includes('locked_payment AS MATERIALIZED')) {
          return Promise.resolve([{ payments: 1 }]);
        }
        if (sql.includes('poisoned_invoice_relation')) {
          return Promise.resolve([
            {
              poisoned_invoice_relation: false,
              poisoned_payment_relation: false,
            },
          ]);
        }
        return Promise.resolve([]);
      }),
      $executeRaw: jest.fn().mockResolvedValue(1),
      payments: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'payment-1',
            invoice_id: 'invoice-1',
            student_id: 'student-1',
            amount: new Prisma.Decimal('50.00'),
            currency: 'KES',
            payment_method: 'bank_transfer',
            notes: null,
            status: 'pending',
            deleted_at: null,
            metadata: null,
          },
        ]),
        create: jest.fn(),
      },
    };
    const prisma = {
      $transaction: jest.fn(async (work: (client: typeof tx) => unknown) =>
        work(tx),
      ),
    };

    await expect(
      createOrReplayBankTransfer(prisma as never, {
        tenantId: 'tenant-1',
        invoiceId: 'invoice-1',
        studentId: 'student-1',
        organizationId: null,
        amount: new Prisma.Decimal('50.00'),
        currency: 'KES',
        reference: 'BANK-REF-1',
        paymentDate: new Date('2026-08-25T00:00:00.000Z'),
        nowMs: 1,
      }),
    ).resolves.toEqual({ id: 'payment-1', status: 'pending' });
    expect(tx.payments.create).not.toHaveBeenCalled();
  });

  it('runs the gateway URL validator for a non-string configured endpoint', async () => {
    const dto = plainToInstance(ConfigurePaymentGatewayDto, {
      collection_url: 42,
    });
    const errors = await validate(dto);

    expect(errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ property: 'collection_url' }),
      ]),
    );
  });

  it('initializes the finance pagination default at the service boundary', () => {
    expect(new FinancePaginationQueryDto().limit).toBe(100);
  });

  it('converts bigint database numerics without arbitrary object coercion', () => {
    expect(decimalFromUnknown(9007199254740993n).toFixed(0)).toBe(
      '9007199254740993',
    );
  });

  it('rejects unsafe raw-SQL aliases before interpolation', () => {
    expect(() => sameCurrencySql('invoice; DROP TABLE', 'KES')).toThrow(
      /unsafe currency alias identifier "invoice; DROP TABLE"/,
    );
  });

  it('rejects an unsupported direct-call subscription payment method', () => {
    expect(() =>
      assertSubscriptionPaymentMethod(
        { method: 'bitcoin', amount: '10.00' } as never,
        'KES',
      ),
    ).toThrow('Unsupported subscription payment method');
  });

  it('rejects a positive Stripe amount outside the safe integer range', () => {
    expect(exactStripeChargeAmount('9007199254740992', 'USD')).toBeNull();
  });
});
