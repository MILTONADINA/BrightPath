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
    expect(res[0]).toMatchObject({
      channel_type: 'sms',
      opted_in: true,
      user_id: 'u2',
    });
  });

  it('list defaults a null is_opted_in to false and null timestamps to null', async () => {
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

    expect(res[0]).toEqual({
      id: 'o2',
      user_id: 'u2',
      channel_type: 'whatsapp',
      opted_in: false,
      consented_at: null,
      revoked_at: null,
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
