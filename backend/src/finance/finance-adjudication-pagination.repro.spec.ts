// Adjudication repro specs (convergence finance cycles 1-2). INV-TRUTH-022:
// every growing management list MUST page with page size <= 100 and a stable
// continuation. Each test asserts the bound and is expected to FAIL on current code.
import { Test, TestingModule } from '@nestjs/testing';
import { FinanceSubscriptionsService } from './finance-subscriptions.service';
import { FinanceFeeRemindersService } from './finance-fee-reminders.service';
import { FinancePaymentGatewaysService } from './finance-payment-gateways.service';
import { FinanceMessageTemplatesService } from './finance-message-templates.service';
import { FinanceProcurementService } from './finance-procurement.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

const takeOf = (fn: jest.Mock): number => fn.mock.calls[0][0].take;

async function build<T>(cls: new (...a: any[]) => T, prisma: any): Promise<T> {
  const module: TestingModule = await Test.createTestingModule({
    providers: [cls, { provide: PrismaService, useValue: prisma }],
  }).compile();
  return module.get(cls);
}

describe('adjudication repro: subscription invoice list (finance-subscriptions.service.ts:100/105)', () => {
  it('listInvoices page size is <= 100 (default and /all route request)', async () => {
    const prisma: any = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      subscription_invoices: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const svc = await build(FinanceSubscriptionsService, prisma);
    await svc.listInvoices(U);
    expect(takeOf(prisma.subscription_invoices.findMany)).toBeLessThanOrEqual(100);
    prisma.subscription_invoices.findMany.mockClear();
    await svc.listInvoices(U, 500);
    expect(takeOf(prisma.subscription_invoices.findMany)).toBeLessThanOrEqual(100);
  });
});

describe('adjudication repro: subscription payment list (finance-subscriptions.service.ts:138)', () => {
  it('listPayments page size is <= 100', async () => {
    const prisma: any = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      subscription_payments: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const svc = await build(FinanceSubscriptionsService, prisma);
    await svc.listPayments(U);
    expect(takeOf(prisma.subscription_payments.findMany)).toBeLessThanOrEqual(100);
  });
});

describe('adjudication repro: fee-reminder logs (finance-fee-reminders.service.ts:144)', () => {
  it('listLogs with limit=500 is bounded to a page of <= 100', async () => {
    const prisma: any = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      fee_reminder_logs: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const svc = await build(FinanceFeeRemindersService, prisma);
    await svc.listLogs(U, undefined, 500);
    expect(takeOf(prisma.fee_reminder_logs.findMany)).toBeLessThanOrEqual(100);
  });
});

describe('adjudication repro: payment gateway list (finance-payment-gateways.service.ts:59)', () => {
  it('listGateways page size is <= 100', async () => {
    const prisma: any = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      payment_gateways: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const svc = await build(FinancePaymentGatewaysService, prisma);
    await svc.listGateways(U);
    expect(takeOf(prisma.payment_gateways.findMany)).toBeLessThanOrEqual(100);
  });
});

describe('adjudication repro: message template list (finance-message-templates.service.ts:61)', () => {
  it('list page size is <= 100', async () => {
    const prisma: any = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      message_templates: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
    };
    const svc = await build(FinanceMessageTemplatesService, prisma);
    await svc.list(U);
    expect(takeOf(prisma.message_templates.findMany)).toBeLessThanOrEqual(100);
  });
});

describe('adjudication repro: requisition list walks full set (procurement-list.helper.ts / finance-procurement.controller.ts:63)', () => {
  it('a limit=5 request returns at most 5 rows, not the whole tenant set', async () => {
    const rows = Array.from({ length: 12 }, (_, i) => ({
      id: `req-${String(i).padStart(2, '0')}`,
      tenant_id: T,
      created_at: new Date(2026, 0, 1 + i),
    }));
    const prisma: any = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      purchase_requisitions: {
        count: jest.fn().mockResolvedValue(rows.length),
        findMany: jest.fn(async (args: any) => {
          const start = args.cursor
            ? rows.findIndex((r) => r.id === args.cursor.id) + 1
            : 0;
          return rows.slice(start, start + args.take);
        }),
      },
      $queryRaw: jest.fn().mockResolvedValue([]),
    };
    const svc = await build(FinanceProcurementService, prisma);
    const result = await svc.listRequisitions(U, 5, {
      tenantWide: true,
      organizationIds: [],
    });
    expect(result.data.length).toBeLessThanOrEqual(5);
  });
});
