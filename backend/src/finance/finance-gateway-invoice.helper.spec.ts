import {
  assertCallerLinkedToInvoiceStudent,
  isValidChargeAmount,
  lockAndAssertCallerLinkedToInvoiceStudent,
  resolveChargeContext,
  resolveLockedChargeContext,
  resolveMpesaPaymentStatus,
} from './finance-gateway-invoice.helper';
import {
  exactStripeChargeAmount,
  toStripeMinorUnit,
} from './stripe-currency-amount.helper';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { emptyObligationHeadroomTables } from '../common/testing/empty-obligation-headroom.spec-helper';

describe('finance-gateway-invoice.helper', () => {
  describe('locked provider initiation snapshot', () => {
    const tenantId = '11111111-1111-4111-8111-111111111111';
    const invoiceId = '22222222-2222-4222-8222-222222222222';
    const studentId = '33333333-3333-4333-8333-333333333333';
    const userId = '44444444-4444-4444-8444-444444444444';

    it('locks and proves the exact invoice before deriving mutable charge fields', async () => {
      const events: string[] = [];
      const tx = {
        ...emptyObligationHeadroomTables(),
        $queryRaw: jest
          .fn()
          .mockImplementationOnce(async () => {
            events.push('lock-relations');
            return [{ invoices: 1n }];
          })
          .mockImplementationOnce(async () => {
            events.push('prove-relations');
            return [
              {
                poisoned_invoice_relation: false,
                poisoned_payment_relation: false,
              },
            ];
          }),
        invoices: {
          findFirst: jest.fn(async () => {
            events.push('derive');
            return {
              student_id: studentId,
              organization_id: 'school-1',
              total_amount: '100.00',
              amount_paid: '25.00',
              currency: 'KES',
              status: 'partial',
            };
          }),
        },
      } as unknown as Prisma.TransactionClient;

      await expect(
        resolveLockedChargeContext(tx, tenantId, invoiceId),
      ).resolves.toEqual(
        expect.objectContaining({
          studentId,
          balance: new Prisma.Decimal('75.00'),
          currency: 'kes',
        }),
      );
      expect(events).toEqual(['lock-relations', 'prove-relations', 'derive']);
    });

    it('locks role, self, guardian, and link rows before checking family access', async () => {
      const events: string[] = [];
      const tx = {
        $queryRaw: jest.fn(async (query: { sql?: string }) => {
          events.push('lock-authorization');
          expect(query.sql).toContain('locked_roles');
          expect(query.sql).toContain('locked_links');
          expect(query.sql).toContain('FOR SHARE');
          return [{ roles: 1n, links: 1n }];
        }),
        user_roles: {
          findMany: jest.fn(async () => {
            events.push('roles');
            return [{ role: 'parent', organization_id: null }];
          }),
        },
        students: { findFirst: jest.fn().mockResolvedValue(null) },
        guardians: {
          findFirst: jest.fn(async () => {
            events.push('guardian-link');
            return { id: 'guardian-1' };
          }),
        },
      } as unknown as Prisma.TransactionClient;

      await expect(
        lockAndAssertCallerLinkedToInvoiceStudent(
          tx,
          userId,
          tenantId,
          {
            studentId,
            organizationId: null,
            balance: new Prisma.Decimal('75.00'),
            currency: 'kes',
          },
          ['parent'],
        ),
      ).resolves.toBeUndefined();
      expect(events).toEqual(['lock-authorization', 'roles', 'guardian-link']);
    });
  });

  describe('resolveChargeContext (terminal-invoice guard)', () => {
    const T = 'tenant-1';
    const INV = 'inv-1';
    const findFirst = jest.fn();
    const prisma = {
      ...emptyObligationHeadroomTables(),
      $queryRaw: jest.fn().mockResolvedValue([
        {
          poisoned_invoice_relation: false,
          poisoned_payment_relation: false,
        },
      ]),
      invoices: { findFirst },
    } as unknown as PrismaService;

    afterEach(() => jest.clearAllMocks());

    it('returns a chargeable context for a payable invoice (outstanding balance)', async () => {
      findFirst.mockResolvedValue({
        student_id: 'stu-1',
        total_amount: 1000,
        amount_paid: 250,
        organization_id: 'school-1',
        currency: 'KES',
        status: 'partial',
      });
      const ctx = await resolveChargeContext(prisma, T, INV);
      expect(ctx).toEqual({
        studentId: 'stu-1',
        organizationId: 'school-1',
        balance: new Prisma.Decimal('750'),
        currency: 'kes',
        // FR-021: the settled invoice rides along for the per-item payer check.
        invoiceId: INV,
      });
    });

    it.each([null, ''])(
      'FR-009: refuses an invoice with no recorded currency (%p) instead of charging KES',
      async (currency) => {
        findFirst.mockResolvedValue({
          student_id: 'stu-1',
          total_amount: 1000,
          amount_paid: 250,
          organization_id: 'school-1',
          currency,
          status: 'partial',
        });
        await expect(
          resolveChargeContext(prisma, T, INV),
        ).rejects.toMatchObject({
          code: 'FINANCE.CURRENCY.UNRESOLVED',
          status: 422,
        });
      },
    );

    it.each(['pending', 'partial', 'overdue', 'sent', 'SENT'])(
      'accepts an issued, outstanding invoice status (%s)',
      async (status) => {
        findFirst.mockResolvedValue({
          student_id: 'stu-1',
          total_amount: 1000,
          amount_paid: 250,
          organization_id: 'school-1',
          currency: 'KES',
          status,
        });
        await expect(resolveChargeContext(prisma, T, INV)).resolves.toEqual(
          expect.objectContaining({ balance: new Prisma.Decimal('750') }),
        );
      },
    );

    it('returns null when the invoice is not in the tenant', async () => {
      findFirst.mockResolvedValue(null);
      expect(await resolveChargeContext(prisma, T, INV)).toBeNull();
    });

    it.each(['draft', 'paid', 'cancelled', 'void', 'refunded', 'CANCELLED'])(
      'returns null for a non-payable invoice status (%s)',
      async (status) => {
        findFirst.mockResolvedValue({
          student_id: 'stu-1',
          total_amount: 1000,
          amount_paid: 0,
          organization_id: 'school-1',
          currency: 'KES',
          status,
        });
        expect(await resolveChargeContext(prisma, T, INV)).toBeNull();
      },
    );

    it('scopes the lookup to the tenant + non-deleted and selects status', async () => {
      findFirst.mockResolvedValue({
        student_id: 'stu-1',
        total_amount: 100,
        amount_paid: 0,
        organization_id: 'school-1',
        currency: 'usd',
        status: 'pending',
      });
      await resolveChargeContext(prisma, T, INV);
      expect(findFirst).toHaveBeenCalledWith({
        where: { id: INV, tenant_id: T, deleted_at: null },
        select: {
          student_id: true,
          total_amount: true,
          amount_paid: true,
          currency: true,
          status: true,
          organization_id: true,
          students: { select: { organization_id: true } },
        },
      });
    });
  });

  describe('toStripeMinorUnit (R68-03)', () => {
    it('multiplies by 100 for normal two-decimal currencies', () => {
      expect(toStripeMinorUnit('100', 'usd')).toBe(10000);
      expect(toStripeMinorUnit('1500.5', 'kes')).toBe(150050);
      expect(toStripeMinorUnit('9.99', 'eur')).toBe(999);
    });

    it('uses Stripe charge exponents, including the UGX compatibility representation', () => {
      // Stripe requires whole UGX but represents it with two trailing zeroes.
      expect(toStripeMinorUnit('50000', 'ugx')).toBe(5_000_000);
      // True zero-decimal charge currencies remain unscaled.
      expect(toStripeMinorUnit('2500', 'rwf')).toBe(2500);
      expect(toStripeMinorUnit('10000', 'xof')).toBe(10000);
      expect(toStripeMinorUnit('750', 'xaf')).toBe(750);
      expect(toStripeMinorUnit('123.6', 'jpy')).toBeNull();
    });

    it('multiplies three-decimal currencies by 1000 rounded to the nearest 10', () => {
      expect(toStripeMinorUnit('10', 'bhd')).toBe(10000);
      expect(toStripeMinorUnit('1.234', 'kwd')).toBeNull();
    });

    it('is case-insensitive and tolerates an empty currency', () => {
      expect(toStripeMinorUnit('10', 'UGX')).toBe(1000);
      expect(toStripeMinorUnit('10', '')).toBe(1000);
    });
  });

  describe('exactStripeChargeAmount', () => {
    it('rejects values Stripe would round in zero- or three-decimal currencies', () => {
      expect(exactStripeChargeAmount('1000.5', 'UGX')).toBeNull();
      expect(exactStripeChargeAmount('1.234', 'KWD')).toBeNull();
    });

    it('returns one identical provider/local amount for representable values', () => {
      expect(exactStripeChargeAmount('50000', 'UGX')).toEqual({
        minorUnit: 5_000_000,
        majorUnit: '50000',
      });
      expect(exactStripeChargeAmount('9.99', 'KES')).toEqual({
        minorUnit: 999,
        majorUnit: '9.99',
      });
      expect(exactStripeChargeAmount('42.37', 'USD')).toEqual({
        minorUnit: 4237,
        majorUnit: '42.37',
      });
    });
  });

  describe('isValidChargeAmount', () => {
    it('accepts a positive exact amount within the balance', () => {
      expect(isValidChargeAmount('50.00', '100.00')).toBe(true);
      expect(isValidChargeAmount('100.00', '100.00')).toBe(true);
      expect(isValidChargeAmount('100.001', '100.00')).toBe(false);
      expect(isValidChargeAmount('100.001', '1000.00')).toBe(false);
    });

    it('rejects zero, negative, non-finite, or over-balance amounts', () => {
      expect(isValidChargeAmount(0, 100)).toBe(false);
      expect(isValidChargeAmount(-5, 100)).toBe(false);
      expect(isValidChargeAmount(Number.NaN, 100)).toBe(false);
      expect(isValidChargeAmount(150, 100)).toBe(false);
    });
  });

  describe('assertCallerLinkedToInvoiceStudent', () => {
    const ctx = {
      studentId: 'student-2',
      organizationId: null,
      balance: new Prisma.Decimal('100'),
      currency: 'kes',
    };
    const userRoles = jest
      .fn()
      .mockResolvedValue([{ role: 'parent' }, { role: 'teacher' }]);
    const guardian = jest.fn().mockResolvedValue(null);
    const prisma = {
      user_roles: { findMany: userRoles },
      students: { findFirst: jest.fn().mockResolvedValue(null) },
      guardians: { findFirst: guardian },
    } as unknown as PrismaService;

    afterEach(() => jest.clearAllMocks());

    it('does not let an excluded secondary staff role bypass parent ownership', async () => {
      await expect(
        assertCallerLinkedToInvoiceStudent(prisma, 'parent-1', 'tenant-1', ctx),
      ).rejects.toThrow(/your own children/i);
      expect(guardian).toHaveBeenCalled();
    });

    it('intersects route-authorized roles with tenant-scoped stored roles', async () => {
      await expect(
        assertCallerLinkedToInvoiceStudent(
          prisma,
          'parent-1',
          'tenant-1',
          ctx,
          ['parent', 'teacher'],
        ),
      ).rejects.toThrow(/your own children/i);
      expect(userRoles).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1', user_id: 'parent-1' },
        }),
      );
    });

    it('fails closed when RolesGuard supplies no authorized role', async () => {
      await expect(
        assertCallerLinkedToInvoiceStudent(
          prisma,
          'parent-1',
          'tenant-1',
          ctx,
          [],
        ),
      ).rejects.toThrow(/authorization context/i);
      expect(userRoles).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1', user_id: 'parent-1' },
        }),
      );
    });
  });

  describe('resolveMpesaPaymentStatus legacy organization provenance', () => {
    it('authorizes an organization-scoped staff row through the linked invoice', async () => {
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
            receipt_number: 'receipt-1',
            metadata: null,
            student_id: 'student-1',
            organization_id: null,
            invoices: { organization_id: 'school-1' },
          }),
        },
        user_roles: {
          findMany: jest
            .fn()
            .mockResolvedValue([
              { role: 'finance', organization_id: 'school-1' },
            ]),
        },
      } as unknown as PrismaService;

      const result = await resolveMpesaPaymentStatus(
        prisma,
        'finance-1',
        'tenant-1',
        'checkout-1',
        ['finance'],
      );

      expect(result).toMatchObject({ id: 'payment-1', status: 'pending' });
      expect(result).not.toHaveProperty('invoices');
    });
  });
});
