import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { MessageOptInsService } from './message-opt-ins.service';
import { PrismaService } from '../prisma/prisma.service';

describe('MessageOptInsService', () => {
  let service: MessageOptInsService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    message_opt_ins: { findMany: jest.fn(), upsert: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MessageOptInsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(MessageOptInsService);
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
  });

  it('throws Forbidden when caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
    await expect(service.list('u1', 'u2')).rejects.toThrow(ForbiddenException);
  });

  it('list maps channel/is_opted_in into the portal shape', async () => {
    prisma.message_opt_ins.findMany.mockResolvedValue([
      {
        id: 'o1',
        user_id: 'u2',
        channel: 'sms',
        is_opted_in: true,
        opted_in_at: new Date(),
        opted_out_at: null,
      },
    ]);
    const res = await service.list('u1', 'u2');
    expect(res).toHaveLength(3);
    expect(res[0]).toMatchObject({
      channel_type: 'sms',
      opted_in: true,
      user_id: 'u2',
    });
  });

  it('list maps null to the effective opt-out default (enabled)', async () => {
    prisma.message_opt_ins.findMany.mockResolvedValue([
      {
        id: 'o2',
        user_id: 'u2',
        channel: 'whatsapp',
        is_opted_in: null,
        opted_in_at: null,
        opted_out_at: null,
      },
    ]);

    const res = await service.list('u1', 'u2');

    expect(res).toHaveLength(3);
    expect(res.find((item) => item.channel_type === 'whatsapp')).toEqual({
      id: 'o2',
      user_id: 'u2',
      channel_type: 'whatsapp',
      opted_in: true,
      consented_at: null,
      revoked_at: null,
    });
  });

  it('synthesizes enabled switches when no opt-in rows exist, matching fan-out defaults', async () => {
    prisma.message_opt_ins.findMany.mockResolvedValue([]);

    const res = await service.list('u1', 'new-user');

    expect(res).toHaveLength(3);
    expect(res.map((item) => item.channel_type)).toEqual([
      'sms',
      'whatsapp',
      'push',
    ]);
    expect(res.every((item) => item.opted_in)).toBe(true);
    expect(res[0].id).toBe('effective-default:new-user:sms');
  });

  it('preserves an explicit opt-out while defaulting the other channels on', async () => {
    prisma.message_opt_ins.findMany.mockResolvedValue([
      {
        id: 'push-deny-tag',
        user_id: 'u2',
        channel: 'push',
        is_opted_in: false,
        opted_in_at: null,
        opted_out_at: new Date('2026-08-16T10:00:00Z'),
      },
    ]);

    const res = await service.list('u1', 'u2');

    expect(res).toHaveLength(3);
    expect(res.find((item) => item.channel_type === 'push')).toMatchObject({
      id: 'push-deny-tag',
      opted_in: false,
    });
    expect(res.find((item) => item.channel_type === 'sms')?.opted_in).toBe(
      true,
    );
  });

  it('INV-TRUTH-004: unsupported rows cannot hide a supported opt-out behind a cap', async () => {
    const stored = [
      ...Array.from({ length: 100 }, (_, i) => ({
        id: `legacy-${i}`,
        user_id: 'u2',
        channel: `legacy-${i}`,
        is_opted_in: true,
        opted_in_at: null,
        opted_out_at: null,
      })),
      {
        id: 'sms-opt-out',
        user_id: 'u2',
        channel: 'sms',
        is_opted_in: false,
        opted_in_at: null,
        opted_out_at: new Date('2026-08-20T12:00:00Z'),
      },
    ];
    prisma.message_opt_ins.findMany.mockImplementationOnce(async (args) => {
      const channels = args.where.channel?.in as string[] | undefined;
      const selected = channels
        ? stored.filter((row) => channels.includes(row.channel))
        : stored;
      return args.take ? selected.slice(0, args.take) : selected;
    });

    const result = await service.list('u1', 'u2');

    expect(result.find((item) => item.channel_type === 'sms')).toMatchObject({
      id: 'sms-opt-out',
      opted_in: false,
    });
  });

  it('upsert keys by (tenant, user, channel) and stamps consent', async () => {
    prisma.message_opt_ins.upsert.mockResolvedValue({
      id: 'o1',
      user_id: 'u2',
      channel: 'sms',
      is_opted_in: true,
      opted_in_at: new Date(),
      opted_out_at: null,
    });
    await service.upsert('u1', 'u2', 'sms', true);
    expect(prisma.message_opt_ins.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id_user_id_channel: {
            tenant_id: 't1',
            user_id: 'u2',
            channel: 'sms',
          },
        },
      }),
    );
  });

  it('upsert revocation stamps opted_out_at', async () => {
    prisma.message_opt_ins.upsert.mockResolvedValue({
      id: 'o1',
      user_id: 'u2',
      channel: 'push',
      is_opted_in: false,
      opted_in_at: null,
      opted_out_at: new Date(),
    });
    const res = await service.upsert('u1', 'u2', 'push', false);
    expect(res.opted_in).toBe(false);
    expect(res.revoked_at).not.toBeNull();
  });
});
