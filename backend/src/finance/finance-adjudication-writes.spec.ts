// Adjudication regression specs (convergence finance cycle 1-2). Each test encodes
// the clause the defect violated; each fails on the unfixed code.
import { Test, TestingModule } from '@nestjs/testing';
import { FinanceFeeReminderTriggerService } from './finance-fee-reminder-trigger.service';
import { FinancePlatformInvoicesController } from './finance-platform-invoices.controller';
import { FinancePlatformInvoicesService } from './finance-platform-invoices.service';
import { FinancePlatformInvoiceActionsService } from './finance-platform-invoice-actions.service';
import { FinanceEmailService } from './finance-email.service';
import { FinancePdfService } from './finance-pdf.service';
import { FinancePlatformWritesService } from './finance-platform-writes.service';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { liveOperatorReads } from '../auth/live-operator.spec-helper';
import { withApprovedReminderPolicy } from './fee-reminder-policy.spec-helper';

const U = 'user-1';
const T = 'tenant-1';

// INV-CONC-002 / partial unique index fee_reminder_logs_queued_delivery_key
// (tenant_id, invoice_id, student_id, channel) WHERE status = 'queued'.
describe('adjudication repro: bulk trigger batch violates queued-claim uniqueness (finance-fee-reminder-trigger.service.ts:138)', () => {
  let service: FinanceFeeReminderTriggerService;
  let prisma: any;

  // FR-013: the claim-key mechanics are pinned under an approved policy.
  withApprovedReminderPolicy();

  beforeEach(async () => {
    prisma = {
      $transaction: jest.fn(async (run: (tx: unknown) => unknown) =>
        run(prisma),
      ),
      $queryRaw: jest.fn().mockResolvedValue([
        {
          poisoned_invoice_relation: false,
          poisoned_payment_relation: false,
        },
      ]),
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      fee_reminder_rules: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'r-1', reminder_type: 'sms' },
          { id: 'r-2', reminder_type: 'sms' },
        ]),
      },
      invoices: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'inv-1', student_id: 's-1' }]),
      },
      fee_reminder_logs: {
        createMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceFeeReminderTriggerService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinanceFeeReminderTriggerService);
  });

  it('never sends two queued rows with the same claim key in one unguarded createMany', async () => {
    await service.trigger(U);
    const call = prisma.fee_reminder_logs.createMany.mock.calls[0][0];
    if (call.skipDuplicates === true) return;
    const keys = call.data.map(
      (r: any) => `${r.invoice_id}|${r.student_id}|${r.channel}`,
    );
    expect(new Set(keys).size).toBe(keys.length);
  });
});

// INV-CONC-002: a key the contract requires must be durable before the effect.
describe('adjudication repro: subscription invoice resend ignores its idempotency key (finance-platform-invoices.controller.ts:86)', () => {
  let controller: FinancePlatformInvoicesController;
  let email: { resendSubscriptionInvoice: jest.Mock };
  const INVOICE = '11111111-2222-4333-8444-555555555555';
  const KEY = `subscription-invoice:${INVOICE}:abcdefgh12`;

  beforeEach(async () => {
    email = {
      resendSubscriptionInvoice: jest.fn().mockResolvedValue({ sent: true }),
    };
    // Durable idempotency store: create() rejects a duplicate key with P2002,
    // as the real unique index does.
    const store = new Map<string, any>();
    const prisma: any = {
      // INV-AUTHZ-350: the caller is a live platform operator.
      ...liveOperatorReads(U),
      user_roles: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ user_id: U, role: 'platform_admin' }),
      },
      subscription_invoices: {
        findFirst: jest.fn().mockResolvedValue({
          tenant_id: T,
          status: 'pending',
          paid_at: null,
        }),
      },
      idempotency_keys: {
        findUnique: jest.fn(({ where }: { where: { key: string } }) =>
          Promise.resolve(store.get(where.key) ?? null),
        ),
        create: jest.fn(({ data }: { data: { key: string } }) => {
          if (store.has(data.key)) return Promise.reject({ code: 'P2002' });
          store.set(data.key, { ...data });
          return Promise.resolve(data);
        }),
        update: jest.fn(
          ({
            where,
            data,
          }: {
            where: { key: string };
            data: Record<string, unknown>;
          }) => {
            store.set(where.key, { ...store.get(where.key), ...data });
            return Promise.resolve(store.get(where.key));
          },
        ),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinancePlatformInvoicesController],
      providers: [
        FinancePlatformInvoicesService,
        FinancePlatformInvoiceActionsService,
        { provide: PrismaService, useValue: prisma },
        { provide: FinanceEmailService, useValue: email },
        { provide: FinancePdfService, useValue: {} },
      ],
    }).compile();
    controller = module.get(FinancePlatformInvoicesController);
  });

  it('a retry with the same resend key does not send the invoice email again', async () => {
    const req = { user: { sub: U } } as any;
    await controller.resend(req, INVOICE, KEY);
    await controller.resend(req, INVOICE, KEY);
    expect(email.resendSubscriptionInvoice).toHaveBeenCalledTimes(1);
  });
});

// INV-SEC-010: a hard delete must not report success while its audit persist is pending.
describe('adjudication repro: plan delete reports success before audit persists (finance-platform-writes.service.ts:76)', () => {
  let service: FinancePlatformWritesService;
  let prisma: any;
  let resolveAudit: () => void;

  beforeEach(async () => {
    prisma = {
      plan_catalog: {
        findUnique: jest.fn().mockResolvedValue({ id: 'plan-1' }),
        update: jest.fn().mockResolvedValue({ id: 'plan-1' }),
      },
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ display_name: 'Gold', is_active: true }])
        .mockResolvedValueOnce([{ used: false }]),
      audit_logs: {
        create: jest.fn(
          () => new Promise<void>((resolve) => (resolveAudit = resolve)),
        ),
      },
    };
    prisma.$transaction = jest.fn((run: (tx: unknown) => unknown) =>
      run(prisma),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinancePlatformWritesService,
        AuditService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinancePlatformWritesService);
  });

  it('does not resolve the delete until the audit row is persisted', async () => {
    let settled = false;
    const pending = service.deleteSubscriptionPlan(U, T, 'plan-1').then(() => {
      settled = true;
    });
    await new Promise((r) => setImmediate(r));
    expect(prisma.plan_catalog.update).toHaveBeenCalled();
    expect(settled).toBe(false);
    resolveAudit();
    await pending;
  });
});
