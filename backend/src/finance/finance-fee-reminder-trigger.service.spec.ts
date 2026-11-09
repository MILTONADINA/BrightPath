import { Test, TestingModule } from '@nestjs/testing';
import { FinanceFeeReminderTriggerService } from './finance-fee-reminder-trigger.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

describe('FinanceFeeReminderTriggerService', () => {
  let service: FinanceFeeReminderTriggerService;
  let prisma: any;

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
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'r-1', reminder_type: 'sms' }]),
      },
      invoices: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'inv-1', student_id: 's-1' }]),
      },
      fee_reminder_logs: {
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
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

  afterEach(() => jest.clearAllMocks());

  it('returns zeros when no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.trigger(U)).toEqual({
      triggered: 0,
      errors: 0,
      processed: 0,
    });
    expect(prisma.fee_reminder_rules.findMany).not.toHaveBeenCalled();
  });

  it('returns zeros when no active rules', async () => {
    prisma.fee_reminder_rules.findMany.mockResolvedValueOnce([]);
    expect(await service.trigger(U)).toEqual({
      triggered: 0,
      errors: 0,
      processed: 0,
    });
    expect(prisma.invoices.findMany).not.toHaveBeenCalled();
  });

  it('returns zeros when no open invoices', async () => {
    prisma.invoices.findMany.mockResolvedValueOnce([]);
    expect(await service.trigger(U)).toEqual({
      triggered: 0,
      errors: 0,
      processed: 0,
    });
    expect(prisma.fee_reminder_logs.createMany).not.toHaveBeenCalled();
  });

  it('scopes the rule query by ruleId when given', async () => {
    await service.trigger(U, 'r-1');
    expect(prisma.fee_reminder_rules.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: T,
          OR: [{ is_active: true }, { is_active: null }],
          id: 'r-1',
        },
      }),
    );
  });

  it('selects a legacy NULL-active rule as enabled and queues its reminder', async () => {
    prisma.fee_reminder_rules.findMany.mockResolvedValueOnce([
      { id: 'legacy-null', reminder_type: 'email' },
    ]);

    await expect(service.trigger(U)).resolves.toMatchObject({ triggered: 1 });
    expect(prisma.fee_reminder_rules.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: T,
          OR: [{ is_active: true }, { is_active: null }],
        },
      }),
    );
    expect(prisma.fee_reminder_logs.createMany).toHaveBeenCalledWith({
      data: [expect.objectContaining({ rule_id: 'legacy-null' })],
      skipDuplicates: true,
    });
  });

  it('writes a tenant-scoped log per rule x invoice and reports counts', async () => {
    prisma.fee_reminder_rules.findMany.mockResolvedValueOnce([
      { id: 'r-1', reminder_type: 'sms' },
      { id: 'r-2', reminder_type: null },
    ]);
    prisma.invoices.findMany.mockResolvedValueOnce([
      { id: 'inv-1', student_id: 's-1' },
      { id: 'inv-2', student_id: 's-2' },
    ]);
    prisma.fee_reminder_logs.createMany.mockResolvedValueOnce({ count: 4 });
    const res = await service.trigger(U);
    expect(prisma.invoices.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: T,
          deleted_at: null,
          status: { in: ['pending', 'partial', 'overdue'] },
        },
      }),
    );
    const arg = prisma.fee_reminder_logs.createMany.mock.calls[0][0];
    expect(arg.data).toHaveLength(4);
    expect(arg.data[0]).toMatchObject({
      tenant_id: T,
      rule_id: 'r-1',
      invoice_id: 'inv-1',
      student_id: 's-1',
      channel: 'sms',
      // Contract honesty: bulk trigger only LOGS, so it queues (never 'sent').
      status: 'queued',
      sent_at: null,
    });
    // r-2 has null reminder_type -> defaults to email
    expect(arg.data.find((d: any) => d.rule_id === 'r-2').channel).toBe(
      'email',
    );
    expect(res).toEqual({ triggered: 4, errors: 0, processed: 4 });
    expect(prisma.$transaction).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({ isolationLevel: 'RepeatableRead' }),
    );
  });

  it('fails closed before publishing when an open tenant invoice has poisoned relations', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([
      {
        poisoned_invoice_relation: true,
        poisoned_payment_relation: false,
      },
    ]);

    await expect(service.trigger(U)).rejects.toThrow(
      'Fee-reminder trigger invoice cohort relation ownership could not be established',
    );

    const preflight = prisma.$queryRaw.mock.calls[0][0];
    expect(preflight.values).toEqual(
      expect.arrayContaining([T, 'pending', 'partial', 'overdue']),
    );
    expect(prisma.invoices.findMany).not.toHaveBeenCalled();
    expect(prisma.fee_reminder_logs.createMany).not.toHaveBeenCalled();
  });

  it('INV-TRUTH-004 exhausts active-rule pages before reminder fan-out', async () => {
    // Distinct channels: rules sharing one channel would share a queued claim
    // key on the single invoice and collapse under the r122 index (INV-CONC-002).
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      id: `r-${String(index).padStart(3, '0')}`,
      reminder_type: `channel-${index}`,
    }));
    prisma.fee_reminder_rules.findMany
      .mockResolvedValueOnce(firstPage)
      .mockResolvedValueOnce([{ id: 'r-100', reminder_type: 'email' }]);
    prisma.fee_reminder_logs.createMany.mockResolvedValueOnce({ count: 101 });

    const result = await service.trigger(U);

    expect(prisma.fee_reminder_rules.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ cursor: { id: 'r-099' }, skip: 1 }),
    );
    expect(
      prisma.fee_reminder_logs.createMany.mock.calls[0][0].data,
    ).toHaveLength(101);
    expect(result).toEqual({ triggered: 101, errors: 0, processed: 101 });
  });

  it('reports errors when createMany writes fewer than requested', async () => {
    prisma.fee_reminder_logs.createMany.mockResolvedValueOnce({ count: 0 });
    const res = await service.trigger(U);
    expect(res).toEqual({ triggered: 0, errors: 1, processed: 0 });
  });
});
