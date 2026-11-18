import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { FinanceFeeRemindersService } from './finance-fee-reminders.service';
import { PrismaService } from '../prisma/prisma.service';
import { toGenerationBoundPage } from './report-generation-cursor.helper';

const U = 'user-1';
const T = 'tenant-1';
const GENERATION_A = 'a'.repeat(32);
const GENERATION_B = 'b'.repeat(32);
const cursorFor = (id: string) =>
  toGenerationBoundPage(
    [
      {
        id: '00000000-0000-4000-8000-000000000999',
        created_at: new Date('2026-08-25T00:00:00.000Z'),
      },
      { id, created_at: new Date('2026-08-24T00:00:00.000Z') },
    ],
    1,
    2,
    GENERATION_A,
  ).meta.nextCursor!;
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
        count: jest.fn().mockResolvedValue(1),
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
      $transaction: jest.fn(),
      $queryRaw: jest.fn().mockResolvedValue([{ generation: GENERATION_A }]),
    };
    prisma.$transaction.mockImplementation((work: (tx: unknown) => unknown) =>
      work(prisma),
    );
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
    expect(res.data[0]).toMatchObject({
      trigger_type: 'before_due',
      days_offset: 3,
      channels: ['sms'],
      is_enabled: true,
      message_template_id: 'tpl-1',
    });
  });

  it('returns a stable <=100 page with an authoritative total', async () => {
    prisma.fee_reminder_rules.findMany.mockResolvedValueOnce(
      Array.from({ length: 101 }, (_unused, index) =>
        rule({ id: `rule-${index}`, created_at: new Date(101 - index) }),
      ),
    );
    prisma.fee_reminder_rules.count.mockResolvedValueOnce(250);
    prisma.fee_reminder_rules.count.mockResolvedValueOnce(173);
    const result = await service.listRules(U, { limit: 100 });
    expect(result.data).toHaveLength(100);
    expect(result.meta).toMatchObject({
      total: 250,
      activeTotal: 173,
      limit: 100,
      hasMore: true,
      nextCursor: expect.any(String),
      generation: GENERATION_A,
    });
    expect(prisma.fee_reminder_rules.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 101,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      }),
    );
    expect(prisma.fee_reminder_rules.count).toHaveBeenNthCalledWith(2, {
      where: {
        tenant_id: T,
        // FR-013: only an explicit true is enabled; a legacy NULL is not.
        is_active: true,
      },
    });
  });

  it.each(['missing', 'foreign-tenant'])(
    'rejects a %s UUID cursor anchor before issuing a page query',
    async () => {
      const anchorId = '11111111-1111-4111-8111-111111111111';
      prisma.fee_reminder_rules.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.listRules(U, {
          after: cursorFor(anchorId),
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(prisma.fee_reminder_rules.findFirst).toHaveBeenCalledWith({
        where: { id: anchorId, tenant_id: T },
        select: { id: true },
      });
      expect(prisma.fee_reminder_rules.findMany).not.toHaveBeenCalled();
      expect(prisma.fee_reminder_rules.count).not.toHaveBeenCalled();
    },
  );

  it('rejects a non-UUID cursor without looking up or paginating it', async () => {
    await expect(
      service.listRules(U, {
        after: cursorFor('not-a-uuid'),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.fee_reminder_rules.findFirst).not.toHaveBeenCalled();
    expect(prisma.fee_reminder_rules.findMany).not.toHaveBeenCalled();
  });

  it('ruleDto maps after_due + on_due correctly', async () => {
    prisma.fee_reminder_rules.findMany.mockResolvedValueOnce([
      rule({ days_before_due: null, days_after_due: 5 }),
      rule({ days_before_due: 0, days_after_due: null, reminder_type: null }),
    ]);
    const res = await service.listRules(U);
    expect(res.data[0]).toMatchObject({
      trigger_type: 'after_due',
      days_offset: 5,
    });
    expect(res.data[1]).toMatchObject({
      trigger_type: 'on_due',
      days_offset: 0,
      channels: [],
    });
  });

  it('409s a same-count continuation after an emitted rule value changes', async () => {
    const anchorId = '11111111-1111-4111-8111-111111111111';
    prisma.$queryRaw.mockResolvedValueOnce([{ generation: GENERATION_B }]);

    await expect(
      service.listRules(U, { after: cursorFor(anchorId), limit: 50 }),
    ).rejects.toMatchObject({ status: 409 });

    expect(prisma.fee_reminder_rules.findFirst).toHaveBeenCalledWith({
      where: { id: anchorId, tenant_id: T },
      select: { id: true },
    });
    expect(prisma.fee_reminder_rules.count).not.toHaveBeenCalled();
    expect(prisma.fee_reminder_rules.findMany).not.toHaveBeenCalled();
  });

  it('ruleDto reads a legacy all-null row as a DISABLED on_due rule (FR-013)', async () => {
    prisma.fee_reminder_rules.findMany.mockResolvedValueOnce([
      rule({
        days_before_due: null,
        days_after_due: null,
        template_id: null,
        is_active: null,
      }),
    ]);

    const res = await service.listRules(U);
    expect(res.data[0]).toMatchObject({
      trigger_type: 'on_due',
      days_offset: 0,
      // FR-013: reminders are disabled by default; a legacy NULL is_active is
      // never read as enabled.
      is_enabled: false,
    });
    expect(res.data[0].message_template_id).toBeUndefined();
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
      // FR-013: a rule is created disabled unless explicitly enabled.
      is_active: false,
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

  it('listLogs filters by ruleId + clamps limit to one page', async () => {
    await service.listLogs(U, 'r-1', 9999);
    const args = prisma.fee_reminder_logs.findMany.mock.calls[0][0];
    expect(args.where).toEqual({ tenant_id: T, rule_id: 'r-1' });
    expect(args.take).toBe(100);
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
    expect(await service.listRules(U)).toEqual({
      data: [],
      meta: {
        total: 0,
        activeTotal: 0,
        limit: 100,
        hasMore: false,
        nextCursor: null,
        generation: 'd41d8cd98f00b204e9800998ecf8427e',
      },
    });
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
