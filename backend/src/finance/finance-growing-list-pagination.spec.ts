import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FinanceSubscriptionsService } from './finance-subscriptions.service';
import { FinanceFeeRemindersService } from './finance-fee-reminders.service';
import { FinancePaymentGatewaysService } from './finance-payment-gateways.service';
import { FeeReminderLogsQueryDto } from './dto/fee-reminder-logs-query.dto';
import { CursorListQueryDto } from '../common/dto/cursor-list-query.dto';
import { encodeCreatedAtCursor } from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';

// INV-TRUTH-022: growing management lists page at <= 100 with a stable,
// explicit continuation. INV-TRUTH-004: a capped page must say hasMore.
const U = 'user-1';
const T = 'tenant-1';

const rows = (n: number, prefix: string) =>
  Array.from({ length: n }, (_, i) => ({
    id: `${prefix}-${String(i).padStart(3, '0')}`,
    created_at: new Date(2026, 0, 1 + i),
    sent_at: new Date(2026, 0, 1 + i),
  }));

async function build<T>(cls: new (...a: any[]) => T, prisma: any): Promise<T> {
  const module: TestingModule = await Test.createTestingModule({
    providers: [cls, { provide: PrismaService, useValue: prisma }],
  }).compile();
  return module.get(cls);
}

describe('growing finance lists page at <= 100 with a continuation (INV-TRUTH-022)', () => {
  describe('subscription invoice ledger', () => {
    const amountRow = (r: any) => ({
      ...r,
      invoice_number: 'INV',
      total_amount: { toFixed: () => '10.00' },
      currency: 'KES',
      status: 'pending',
      due_date: null,
      paid_at: null,
      billing_period_start: null,
      billing_period_end: null,
    });

    it('returns one page of 100 with hasMore, nextCursor and a DB count', async () => {
      const prisma: any = {
        profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
        subscription_invoices: {
          findMany: jest
            .fn()
            .mockResolvedValue(rows(101, 'inv').map(amountRow)),
          count: jest.fn().mockResolvedValue(250),
        },
      };
      const svc = await build(FinanceSubscriptionsService, prisma);
      const page: any = await svc.invoicePage(U, { limit: 500 } as any);
      expect(
        prisma.subscription_invoices.findMany.mock.calls[0][0],
      ).toMatchObject({
        take: 101,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      });
      expect(prisma.subscription_invoices.count).toHaveBeenCalledWith({
        where: { tenant_id: T },
      });
      expect(page.data).toHaveLength(100);
      expect(page.meta).toMatchObject({
        total: 250,
        limit: 100,
        hasMore: true,
      });
      expect(page.meta.nextCursor).toEqual(expect.any(String));
    });

    it('forwards a continuation cursor to the keyset query', async () => {
      const prisma: any = {
        profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
        subscription_invoices: {
          findMany: jest.fn().mockResolvedValue([]),
          count: jest.fn().mockResolvedValue(0),
        },
      };
      const svc = await build(FinanceSubscriptionsService, prisma);
      const after = encodeCreatedAtCursor({ id: 'inv-040', created_at: null });
      await svc.invoicePage(U, { limit: 20, after } as any);
      expect(
        prisma.subscription_invoices.findMany.mock.calls[0][0],
      ).toMatchObject({
        cursor: { id: 'inv-040' },
        skip: 1,
        take: 21,
      });
    });

    it('rejects a malformed cursor instead of restarting the list', async () => {
      const prisma: any = {
        profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
        subscription_invoices: { findMany: jest.fn(), count: jest.fn() },
      };
      const svc = await build(FinanceSubscriptionsService, prisma);
      await expect(
        svc.invoicePage(U, { after: 'not-a-cursor' } as any),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.subscription_invoices.findMany).not.toHaveBeenCalled();
    });

    it('listInvoices (recent window) never exceeds 100 rows', async () => {
      const prisma: any = {
        profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
        subscription_invoices: { findMany: jest.fn().mockResolvedValue([]) },
      };
      const svc = await build(FinanceSubscriptionsService, prisma);
      await svc.listInvoices(U, 100000);
      expect(prisma.subscription_invoices.findMany.mock.calls[0][0].take).toBe(
        100,
      );
    });

    it('listPayments never reads more than 100 rows', async () => {
      const prisma: any = {
        profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
        subscription_payments: { findMany: jest.fn().mockResolvedValue([]) },
      };
      const svc = await build(FinanceSubscriptionsService, prisma);
      await svc.listPayments(U);
      expect(prisma.subscription_payments.findMany.mock.calls[0][0].take).toBe(
        100,
      );
    });
  });

  describe('fee reminder logs', () => {
    it('logsPage reads limit+1, counts with the same where, and reports hasMore', async () => {
      const prisma: any = {
        profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
        fee_reminder_logs: {
          findMany: jest.fn().mockResolvedValue(rows(101, 'log')),
          count: jest.fn().mockResolvedValue(300),
        },
      };
      const svc = await build(FinanceFeeRemindersService, prisma);
      const page: any = await svc.logsPage(U, {
        ruleId: 'r-1',
        limit: 500,
      } as any);
      expect(prisma.fee_reminder_logs.findMany.mock.calls[0][0]).toMatchObject({
        where: { tenant_id: T, rule_id: 'r-1' },
        take: 101,
        orderBy: [{ sent_at: 'desc' }, { id: 'desc' }],
      });
      expect(prisma.fee_reminder_logs.count).toHaveBeenCalledWith({
        where: { tenant_id: T, rule_id: 'r-1' },
      });
      expect(page.data).toHaveLength(100);
      expect(page.meta).toMatchObject({
        total: 300,
        limit: 100,
        hasMore: true,
      });
    });

    it('logsPage returns an authoritative empty page without a tenant', async () => {
      const prisma: any = {
        profiles: {
          findUnique: jest.fn().mockResolvedValue({ tenant_id: null }),
        },
        fee_reminder_logs: { findMany: jest.fn(), count: jest.fn() },
      };
      const svc = await build(FinanceFeeRemindersService, prisma);
      expect(await svc.logsPage(U, {} as any)).toEqual({
        data: [],
        meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
      });
      expect(prisma.fee_reminder_logs.findMany).not.toHaveBeenCalled();
    });
  });

  describe('payment gateways', () => {
    it('gatewayPage reads limit+1 gateways and reports hasMore', async () => {
      const gw = (i: number) => ({
        id: `gw-${i}`,
        name: 'Stripe',
        provider: 'stripe',
        environment: 'live',
        is_active: true,
        is_default: false,
        config_encrypted: 'x',
        created_at: new Date(2026, 0, 1 + i),
      });
      const prisma: any = {
        profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
        payment_gateways: {
          findMany: jest
            .fn()
            .mockResolvedValue(Array.from({ length: 101 }, (_, i) => gw(i))),
          count: jest.fn().mockResolvedValue(101),
        },
      };
      const svc = await build(FinancePaymentGatewaysService, prisma);
      const page: any = await svc.gatewayPage(U, { limit: 500 } as any);
      expect(prisma.payment_gateways.findMany.mock.calls[0][0]).toMatchObject({
        where: { tenant_id: T },
        take: 101,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      });
      expect(page.data).toHaveLength(100);
      expect(page.meta).toMatchObject({
        total: 101,
        limit: 100,
        hasMore: true,
      });
    });
  });

  describe('query validation (class-validator)', () => {
    it('caps the cursor page limit at 100 and rejects 101', async () => {
      const ok = plainToInstance(CursorListQueryDto, { limit: '100' });
      const tooBig = plainToInstance(CursorListQueryDto, { limit: '101' });
      expect(await validate(ok)).toHaveLength(0);
      expect(await validate(tooBig)).not.toHaveLength(0);
    });

    it('rejects a non-UUID ruleId on the fee reminder logs query', async () => {
      const bad = plainToInstance(FeeReminderLogsQueryDto, { ruleId: 'r-1' });
      expect(await validate(bad)).not.toHaveLength(0);
    });
  });
});
