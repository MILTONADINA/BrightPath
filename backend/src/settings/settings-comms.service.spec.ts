import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import { SettingsCommsService } from './settings-comms.service';
import {
  assertSmsDispatchAllowed,
  getSmsDispatchPolicy,
  SmsPolicyDb,
} from './settings-comms-dispatch.guard';

describe('SMS dispatch policy (settings-comms-dispatch.guard)', () => {
  let db: {
    sms_settings: { findFirst: jest.Mock };
    communication_settings: { findFirst: jest.Mock };
    broadcast_logs: { aggregate: jest.Mock };
  };

  beforeEach(() => {
    db = {
      sms_settings: { findFirst: jest.fn().mockResolvedValue(null) },
      communication_settings: { findFirst: jest.fn().mockResolvedValue(null) },
      broadcast_logs: {
        aggregate: jest.fn().mockResolvedValue({ _sum: { sent_count: null } }),
      },
    };
  });

  const asDb = () => db as unknown as SmsPolicyDb;

  it('allows an unconfigured tenant unchanged and never runs the counter query', async () => {
    const policy = await getSmsDispatchPolicy(asDb(), 't-1', 500);
    expect(policy).toEqual({
      allowed: true,
      reason: null,
      daily_limit: null,
      sent_today: 0,
      remaining_today: null,
    });
    expect(db.broadcast_logs.aggregate).not.toHaveBeenCalled();
    // Tenant isolation is the explicit tenant_id filter (service_role bypasses RLS).
    expect(db.sms_settings.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 't-1' },
      select: { is_active: true, daily_limit: true },
    });
    expect(db.communication_settings.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 't-1', channel: 'sms' },
      select: { is_enabled: true, daily_limit: true },
    });
  });

  it('blocks when sms_settings.is_active is explicitly false', async () => {
    db.sms_settings.findFirst.mockResolvedValue({
      is_active: false,
      daily_limit: 1000,
    });
    const policy = await getSmsDispatchPolicy(asDb(), 't-1', 1);
    expect(policy.allowed).toBe(false);
    expect(policy.reason).toBe('SMS_DISABLED_BY_SCHOOL');
    await expect(assertSmsDispatchAllowed(asDb(), 't-1', 1)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('blocks when the communication_settings sms channel row is explicitly disabled', async () => {
    db.communication_settings.findFirst.mockResolvedValue({
      is_enabled: false,
      daily_limit: null,
    });
    await expect(assertSmsDispatchAllowed(asDb(), 't-1', 3)).rejects.toThrow(
      /SMS_DISABLED_BY_SCHOOL/,
    );
  });

  it('treats a null is_active (never-configured column) as NOT disabling', async () => {
    db.sms_settings.findFirst.mockResolvedValue({
      is_active: null,
      daily_limit: null,
    });
    const policy = await getSmsDispatchPolicy(asDb(), 't-1', 10);
    expect(policy.allowed).toBe(true);
  });

  it('enforces the daily limit against the existing broadcast_logs counter (UTC day, tenant-scoped)', async () => {
    db.sms_settings.findFirst.mockResolvedValue({
      is_active: true,
      daily_limit: 200,
    });
    db.broadcast_logs.aggregate.mockResolvedValue({
      _sum: { sent_count: 180 },
    });

    const ok = await getSmsDispatchPolicy(asDb(), 't-1', 20);
    expect(ok).toMatchObject({
      allowed: true,
      daily_limit: 200,
      sent_today: 180,
      remaining_today: 20,
    });

    const blocked = await getSmsDispatchPolicy(asDb(), 't-1', 21);
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toBe('SMS_DAILY_LIMIT_REACHED');
    await expect(assertSmsDispatchAllowed(asDb(), 't-1', 21)).rejects.toThrow(
      /SMS_DAILY_LIMIT_REACHED: 180\/200/,
    );

    const where = db.broadcast_logs.aggregate.mock.calls[0][0].where;
    expect(where.tenant_id).toBe('t-1');
    expect(where.broadcast_type).toBe('sms');
    expect(where.sent_at.gte).toBeInstanceOf(Date);
    expect(where.sent_at.gte.getUTCHours()).toBe(0);
    expect(where.sent_at.gte.getUTCMinutes()).toBe(0);
  });

  it('applies the tighter of the two configured limits and treats a null sum as 0', async () => {
    db.sms_settings.findFirst.mockResolvedValue({
      is_active: true,
      daily_limit: 1000,
    });
    db.communication_settings.findFirst.mockResolvedValue({
      is_enabled: true,
      daily_limit: 200,
    });
    const policy = await getSmsDispatchPolicy(asDb(), 't-1', 200);
    expect(policy).toMatchObject({
      allowed: true,
      daily_limit: 200,
      sent_today: 0,
      remaining_today: 200,
    });
    await expect(
      getSmsDispatchPolicy(asDb(), 't-1', 201),
    ).resolves.toMatchObject({
      allowed: false,
      reason: 'SMS_DAILY_LIMIT_REACHED',
    });
  });

  it('assertSmsDispatchAllowed is a no-op without a tenant id (internal callers unchanged)', async () => {
    const result = await assertSmsDispatchAllowed(asDb(), undefined, 5);
    expect(result).toBeNull();
    expect(db.sms_settings.findFirst).not.toHaveBeenCalled();
  });
});

describe('SettingsCommsService (policy fields persistence)', () => {
  let service: SettingsCommsService;
  let prisma: {
    sms_settings: {
      findFirst: jest.Mock;
      update: jest.Mock;
      create: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      sms_settings: {
        findFirst: jest.fn().mockResolvedValue(null),
        update: jest.fn(),
        create: jest.fn(),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SettingsCommsService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: EncryptionService,
          useValue: { encryptIfPresent: jest.fn().mockReturnValue(undefined) },
        },
      ],
    }).compile();
    service = module.get(SettingsCommsService);
  });

  it('persists is_active and daily_limit on create so the dispatch guard has real inputs', async () => {
    await service.upsertSmsSettings('t-1', {
      provider: 'africastalking',
      is_active: true,
      daily_limit: 200,
    });
    expect(prisma.sms_settings.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 't-1',
        is_active: true,
        daily_limit: 200,
      }),
    });
  });
});
