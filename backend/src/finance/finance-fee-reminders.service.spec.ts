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

  it('ruleDto reads a legacy all-null row as an enabled on_due rule', async () => {
    prisma.fee_reminder_rules.findMany.mockResolvedValueOnce([
      rule({
        days_before_due: null,
        days_after_due: null,
        template_id: null,
        is_active: null,
      }),
    ]);

    const res = await service.listRules(U);
    expect(res[0]).toMatchObject({
      trigger_type: 'on_due',
      days_offset: 0,
      // A NULL is_active column is the pre-default state, not "disabled" — the
      // portal toggle must not read it as off.
      is_enabled: true,
    });
    expect(res[0].message_template_id).toBeUndefined();
  });

  it('createRule defaults the channel to email when none is supplied', async () => {
    await service.createRule(U, {
      name: 'R',
      trigger_type: 'on_due',
      days_offset: 0,
    });

    expect(
      prisma.fee_reminder_rules.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: T,
      days_before_due: 0,
      days_after_due: null,
      reminder_type: 'email',
    });
  });

  it('stats reports a 0 delivery rate (never NaN) when nothing reached a terminal outcome', async () => {
    prisma.fee_reminder_logs.groupBy.mockResolvedValueOnce([
      { status: 'queued', _count: { _all: 4 } },
    ]);

    expect(await service.stats(U)).toEqual({
      total_sent: 0,
      total_delivered: 0,
      total_failed: 0,
      delivery_rate: 0,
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

  it('updateRule maps the portal channel/template/enabled fields onto their DB columns', async () => {
    prisma.fee_reminder_rules.findFirst.mockResolvedValueOnce(
      rule({
        reminder_type: 'whatsapp',
        template_id: 'tpl-9',
        is_active: false,
      }),
    );

    const res = await service.updateRule(U, 'r-1', {
      channels: ['whatsapp'],
      message_template_id: 'tpl-9',
      is_enabled: false,
    });

    const call = prisma.fee_reminder_rules.updateMany.mock.calls[0][0];
    // tenant_id is the only isolation on the Prisma path (service_role bypasses
    // RLS) — without it this PATCH would edit another school's rule by id.
    expect(call.where).toEqual({ id: 'r-1', tenant_id: T });
    expect(call.data).toMatchObject({
      reminder_type: 'whatsapp',
      template_id: 'tpl-9',
      is_active: false,
    });
    // trigger_type was not sent, so the day offsets must be left alone.
    expect(call.data).not.toHaveProperty('days_before_due');
    expect(call.data).not.toHaveProperty('days_after_due');
    expect(res).toMatchObject({
      channels: ['whatsapp'],
      message_template_id: 'tpl-9',
      is_enabled: false,
    });
  });

  it('updateRule falls back to email for an emptied channel list and skips an omitted template', async () => {
    // reminder_type is a single-valued NOT-NULL-in-practice column: an emptied
    // channels array must not blank the channel the reminder is sent on. An
    // omitted message_template_id is "unchanged", not "clear it".
    await service.updateRule(U, 'r-1', {
      channels: [],
      message_template_id: undefined,
    });

    const data = prisma.fee_reminder_rules.updateMany.mock.calls[0][0].data;
    expect(data.reminder_type).toBe('email');
    expect(data).not.toHaveProperty('template_id');
  });

  it('updateRule defaults a missing days_offset to 0 for on_due', async () => {
    await service.updateRule(U, 'r-1', { trigger_type: 'on_due' });

    expect(
      prisma.fee_reminder_rules.updateMany.mock.calls[0][0].data,
    ).toMatchObject({ days_before_due: 0, days_after_due: null });
  });

  it('listLogs reports a log with no status as pending', async () => {
    prisma.fee_reminder_logs.findMany.mockResolvedValueOnce([
      {
        id: 'l-2',
        rule_id: 'r-1',
        student_id: 's-1',
        sent_at: null,
        channel: 'email',
        status: null,
      },
    ]);

    expect((await service.listLogs(U))[0]).toMatchObject({
      id: 'l-2',
      status: 'pending',
    });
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

  it('refuses every rule mutation without a tenant instead of writing unscoped', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);

    // A missing tenant must never degrade to an id-only write — that would
    // reach across tenants, since Prisma runs as service_role and bypasses RLS.
    await expect(service.updateRule(U, 'r-1', { name: 'x' })).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.toggleRule(U, 'r-1', true)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.removeRule(U, 'r-1')).rejects.toThrow(
      ForbiddenException,
    );

    expect(prisma.fee_reminder_rules.updateMany).not.toHaveBeenCalled();
    expect(prisma.fee_reminder_rules.deleteMany).not.toHaveBeenCalled();
    expect(prisma.fee_reminder_rules.create).not.toHaveBeenCalled();
  });
});
