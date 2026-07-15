import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { FinanceFeeRemindersService } from './finance-fee-reminders.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';
const rule = (over = {}) => ({
  id: 'r-1',
  tenant_id: T,
  name: 'R',
  days_before_due: 3,
  days_after_due: null,
  reminder_type: 'sms',
  template_id: 'tpl-1',
  is_active: true,
  created_at: null,
  ...over,
});

describe('FinanceFeeRemindersService', () => {
  let service: FinanceFeeRemindersService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      fee_reminder_rules: {
        findMany: jest.fn().mockResolvedValue([rule()]),
        create: jest.fn().mockResolvedValue(rule()),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue(rule()),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      fee_reminder_logs: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'l-1',
            rule_id: 'r-1',
            student_id: 's-1',
            sent_at: null,
            channel: 'sms',
            status: 'sent',
          },
        ]),
        groupBy: jest.fn().mockResolvedValue([
          { status: 'sent', _count: { _all: 5 } },
          { status: 'failed', _count: { _all: 3 } },
          { status: 'queued', _count: { _all: 2 } },
        ]),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceFeeRemindersService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinanceFeeRemindersService);
  });

  afterEach(() => jest.clearAllMocks());

  it('listRules derives trigger_type=before_due + channels from reminder_type', async () => {
    const res = await service.listRules(U);
    expect(res[0]).toMatchObject({
      trigger_type: 'before_due',
      days_offset: 3,
      channels: ['sms'],
      is_enabled: true,
      message_template_id: 'tpl-1',
    });
  });

  it('ruleDto maps after_due + on_due correctly', async () => {
    prisma.fee_reminder_rules.findMany.mockResolvedValueOnce([
      rule({ days_before_due: null, days_after_due: 5 }),
      rule({ days_before_due: 0, days_after_due: null, reminder_type: null }),
    ]);
    const res = await service.listRules(U);
    expect(res[0]).toMatchObject({ trigger_type: 'after_due', days_offset: 5 });
    expect(res[1]).toMatchObject({
      trigger_type: 'on_due',
      days_offset: 0,
      channels: [],
    });
  });

  it('createRule maps before_due → days_before_due', async () => {
    await service.createRule(U, {
      name: 'R',
      trigger_type: 'before_due',
      days_offset: 7,
      channels: ['email'],
    });
    expect(
      prisma.fee_reminder_rules.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: T,
      days_before_due: 7,
      days_after_due: null,
      reminder_type: 'email',
      is_active: true,
    });
  });

  it('updateRule remaps trigger + 404s', async () => {
    await service.updateRule(U, 'r-1', {
      trigger_type: 'after_due',
      days_offset: 2,
    });
    expect(
      prisma.fee_reminder_rules.updateMany.mock.calls[0][0].data,
    ).toMatchObject({
      days_after_due: 2,
      days_before_due: null,
    });
    prisma.fee_reminder_rules.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(service.updateRule(U, 'r-x', { name: 'x' })).rejects.toThrow(
      NotFoundException,
    );
  });

  it('toggleRule + removeRule 404 when nothing matched', async () => {
    expect(await service.toggleRule(U, 'r-1', false)).toEqual({
      success: true,
    });
    expect(await service.removeRule(U, 'r-1')).toEqual({ success: true });
    prisma.fee_reminder_rules.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(service.toggleRule(U, 'r-x', true)).rejects.toThrow(
      NotFoundException,
    );
    prisma.fee_reminder_rules.deleteMany.mockResolvedValueOnce({ count: 0 });
    await expect(service.removeRule(U, 'r-x')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('listLogs filters by ruleId + clamps limit', async () => {
    await service.listLogs(U, 'r-1', 9999);
    const args = prisma.fee_reminder_logs.findMany.mock.calls[0][0];
    expect(args.where).toEqual({ tenant_id: T, rule_id: 'r-1' });
    expect(args.take).toBe(500);
  });

  it('stats aggregates delivery rate', async () => {
    const res = await service.stats(U);
    expect(res).toEqual({
      // 'sent' IS delivered (no 'delivered' value is ever written); 'queued' is
      // not yet an attempt, so it's excluded from the rate denominator.
      total_sent: 5,
      total_delivered: 5,
      total_failed: 3,
      delivery_rate: 62.5, // 5 / (5 sent + 3 failed)
    });
  });

  it('degrades without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect(await service.listRules(U)).toEqual([]);
    expect(await service.listLogs(U)).toEqual([]);
    expect((await service.stats(U)).total_sent).toBe(0);
    await expect(service.createRule(U, {} as any)).rejects.toThrow(
      ForbiddenException,
    );
  });
});
