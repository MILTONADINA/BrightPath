import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { FinanceReportsController } from './finance-reports.controller';
import { settlePaymentInstallment } from './payment-installment-settlement.helper';
import { FinanceHouseholdsService } from './finance-households.service';
import { FinancePlatformInvoiceActionsService } from './finance-platform-invoice-actions.service';
import { FinanceOrgMgmtService } from './finance-org-mgmt.service';
import { completeReceipt } from './receipt-completion.helper';
import { FinancePayerPaymentsService } from './finance-payer-payments.service';
import { FinancePaymentHistoryController } from './finance-payment-history.controller';
import { findPaymentsByInvoiceIds } from './payments-scoped-read.helper';
import { BankTransferService } from './bank-transfer.service';
import {
  liveOperatorGrantReads,
  tenantlessProfileReads,
} from '../auth/live-operator.spec-helper';

describe('finance defensive service branches D (r124 coverage)', () => {
  describe('report date error translation', () => {
    const response = {} as never;
    const request = {
      user: { sub: 'actor-1' },
      organizationScope: { tenantWide: true, organizationIds: [] },
    } as never;

    it('translates a calendar RangeError to a request error', async () => {
      const prisma = {
        profiles: {
          findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
        },
      };
      const controller = new FinanceReportsController(
        prisma as never,
        {} as never,
      );

      await expect(
        controller.exportReport(request, response, {
          start_date: 'not-a-calendar-day',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('does not disguise an infrastructure error as invalid client input', async () => {
      const infrastructureError = new Error('tenant timezone lookup failed');
      const prisma = {
        profiles: {
          findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
        },
        tenants: {
          findUnique: jest.fn().mockRejectedValue(infrastructureError),
        },
      };
      const controller = new FinanceReportsController(
        prisma as never,
        {} as never,
      );

      await expect(
        controller.exportReport(request, response, {
          start_date: '2026-08-01',
        }),
      ).rejects.toBe(infrastructureError);
    });
  });

  describe('installment settlement locked-state guards', () => {
    const tenantId = 'tenant-1';
    const planId = 'plan-1';
    const installmentId = 'installment-1';

    function harness(overrides?: {
      invoiceId?: string | null;
      invoice?: Record<string, unknown> | null;
      installmentPaymentId?: string | null;
      planUpdateCount?: number;
    }) {
      const plan = {
        id: planId,
        status: 'active',
        invoice_id: overrides?.invoiceId ?? null,
        student_id: 'student-1',
        currency: 'KES',
        organization_id: null,
      };
      const installment = {
        id: installmentId,
        amount: new Prisma.Decimal('50.00'),
        due_date: new Date('2026-08-25T00:00:00.000Z'),
        status: overrides?.installmentPaymentId ? 'paid' : 'pending',
        paid_date: null,
        payment_id: overrides?.installmentPaymentId ?? null,
      };
      const tx = {
        $queryRaw: jest.fn().mockImplementation((query) => {
          const sql = query?.strings?.join(' ') ?? '';
          if (sql.includes('locked_plan AS MATERIALIZED')) {
            return Promise.resolve([
              { ...plan, plans: 1, students: 1, installments: 1 },
            ]);
          }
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
                poisoned_schedule: false,
              },
            ]);
          }
          return Promise.resolve([plan]);
        }),
        payment_installments: {
          findFirst: jest.fn().mockResolvedValue(installment),
          update: jest.fn().mockResolvedValue({
            ...installment,
            status: 'paid',
          }),
          count: jest.fn().mockResolvedValue(0),
        },
        invoices: {
          findFirst: jest.fn().mockResolvedValue(overrides?.invoice ?? null),
          updateMany: jest.fn(),
        },
        payments: {
          create: jest.fn().mockResolvedValue({ id: 'payment-1' }),
        },
        payment_plans: {
          updateMany: jest
            .fn()
            .mockResolvedValue({ count: overrides?.planUpdateCount ?? 1 }),
        },
      };
      const prisma = {
        tenants: {
          findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
        },
        $transaction: jest.fn(async (work: (client: typeof tx) => unknown) =>
          work(tx),
        ),
      };
      return { prisma, tx };
    }

    it('rejects a plan whose linked invoice disappeared under the lock', async () => {
      const { prisma, tx } = harness({
        invoiceId: 'invoice-missing',
        invoice: null,
      });

      await expect(
        settlePaymentInstallment(
          prisma as never,
          tenantId,
          planId,
          installmentId,
          'actor-1',
        ),
      ).rejects.toThrow('Invoice invoice-missing not found');
      expect(tx.payments.create).not.toHaveBeenCalled();
    });

    it('rejects an invoice whose denomination differs from the plan', async () => {
      const { prisma, tx } = harness({
        invoiceId: 'invoice-1',
        invoice: {
          currency: 'USD',
          status: 'pending',
          total_amount: new Prisma.Decimal('100.00'),
          amount_paid: new Prisma.Decimal('0.00'),
        },
      });

      await expect(
        settlePaymentInstallment(
          prisma as never,
          tenantId,
          planId,
          installmentId,
          'actor-1',
        ),
      ).rejects.toThrow('Payment plan currency does not match');
      expect(tx.payments.create).not.toHaveBeenCalled();
    });

    it('fails closed when the final plan completion compare-and-set misses', async () => {
      const { prisma } = harness({
        installmentPaymentId: 'payment-existing',
        planUpdateCount: 0,
      });

      await expect(
        settlePaymentInstallment(
          prisma as never,
          tenantId,
          planId,
          installmentId,
          'actor-1',
        ),
      ).rejects.toThrow(`Payment plan ${planId} not found`);
    });
  });

  describe('household update fail-closed behavior', () => {
    it('requires tenant context on update, not only list and create', async () => {
      const prisma = {
        profiles: { findUnique: jest.fn().mockResolvedValue(null) },
      };
      const service = new FinanceHouseholdsService(prisma as never);

      await expect(
        service.update(
          'actor-1',
          'household-1',
          { name: 'Updated' },
          { tenantWide: true, organizationIds: [] },
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('rejects a row that vanishes after the scoped update succeeds', async () => {
      const tx = {
        $queryRaw: jest.fn().mockResolvedValue([{ id: 'household-1' }]),
        households: {
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          findFirst: jest.fn().mockResolvedValue(null),
        },
      };
      const prisma = {
        profiles: {
          findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
        },
        $transaction: jest.fn(async (work: (client: typeof tx) => unknown) =>
          work(tx),
        ),
      };
      const service = new FinanceHouseholdsService(prisma as never);

      await expect(
        service.update(
          'actor-1',
          'household-1',
          { name: 'Updated' },
          { tenantWide: true, organizationIds: [] },
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  it('requires at least one editable platform invoice field', async () => {
    const service = new FinancePlatformInvoiceActionsService(
      {} as never,
      {} as never,
      {} as never,
    );

    await expect(service.update('actor-1', 'invoice-1', {})).rejects.toThrow(
      'At least one editable field is required',
    );
  });

  it('hides a platform invoice that disappears after admin authorization', async () => {
    const prisma = {
      // INV-AUTHZ-350: the caller holds a live operator grant.
      ...liveOperatorGrantReads('actor-1'),
      profiles: tenantlessProfileReads(),
      user_roles: { findFirst: jest.fn().mockResolvedValue({ id: 'grant-1' }) },
      subscription_invoices: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const service = new FinancePlatformInvoiceActionsService(
      prisma as never,
      {} as never,
      {} as never,
    );

    await expect(service.resend('actor-1', 'invoice-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('requires explicit school scope for both billing-contact reads and writes', async () => {
    const service = new FinanceOrgMgmtService({} as never);

    await expect(
      service.getBillingContact('actor-1', 'school-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.setBillingContact('actor-1', 'school-1', {
        name: 'Amina',
        email: 'amina@example.test',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('distinguishes a missing receipt lock row from a vanished locked receipt', async () => {
    const missingLock = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      payments: { findFirst: jest.fn() },
    };
    await expect(
      completeReceipt(missingLock as never, 'tenant-1', 'receipt-1', {}),
    ).rejects.toBeInstanceOf(NotFoundException);

    const vanished = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'receipt-1' }]),
      payments: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    await expect(
      completeReceipt(vanished as never, 'tenant-1', 'receipt-1', {}),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('requires a tenant before payer status authorization', async () => {
    const service = new FinancePayerPaymentsService(
      {
        profiles: { findUnique: jest.fn().mockResolvedValue(null) },
      } as never,
      {} as never,
    );

    await expect(
      service.status('actor-1', 'payment-1', ['parent']),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('requires a request tenant before reading a student payment history', async () => {
    const controller = new FinancePaymentHistoryController({} as never);

    await expect(
      controller.getStudentPaymentHistory(
        { user: { tenant_id: null } } as never,
        'student-1',
        {},
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('returns no cross-invoice payments without a profile tenant', async () => {
    const prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue(null) },
      payments: { findMany: jest.fn() },
    };

    await expect(
      findPaymentsByInvoiceIds(prisma as never, 'actor-1', ['invoice-1']),
    ).resolves.toEqual([]);
    expect(prisma.payments.findMany).not.toHaveBeenCalled();
  });

  describe('bank transfer tenant and invoice binding', () => {
    it('hides an unresolvable invoice from the payable destinations list', async () => {
      const prisma = {
        profiles: {
          findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
        },
        invoices: { findFirst: jest.fn().mockResolvedValue(null) },
        $queryRaw: jest.fn().mockResolvedValue([
          {
            poisoned_invoice_relation: false,
            poisoned_payment_relation: false,
          },
        ]),
      };
      const service = new BankTransferService(prisma as never);

      await expect(
        service.listPayableAccounts('actor-1', 'invoice-missing'),
      ).rejects.toMatchObject({ status: 404 });
    });

    it('rejects transfer recording before any invoice lookup without a tenant', async () => {
      const prisma = {
        profiles: { findUnique: jest.fn().mockResolvedValue(null) },
        invoices: { findFirst: jest.fn() },
      };
      const service = new BankTransferService(prisma as never);

      await expect(
        service.recordBankTransfer(
          'actor-1',
          {
            invoice_id: 'invoice-1',
            amount: '10.00',
            payment_reference: 'REF-1',
            bank_account_id: 'bank-1',
          },
          1,
        ),
      ).rejects.toMatchObject({ status: 404 });
      expect(prisma.invoices.findFirst).not.toHaveBeenCalled();
    });
  });
});
