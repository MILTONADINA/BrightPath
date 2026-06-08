import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { NotificationsSentService } from './notifications-sent.service';
import { PrismaService } from '../prisma/prisma.service';

describe('NotificationsSentService', () => {
  let service: NotificationsSentService;
  let prisma: { profiles: { findUnique: jest.Mock } };

  beforeEach(async () => {
    prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't-1' }),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsSentService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(NotificationsSentService);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns an empty list for a tenant-scoped caller', async () => {
    const res = await service.listSent('u-1');
    expect(res).toEqual([]);
    expect(prisma.profiles.findUnique).toHaveBeenCalledWith({
      where: { id: 'u-1' },
      select: { tenant_id: true },
    });
  });

  it('throws when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    await expect(service.listSent('u-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('throws when the profile tenant is null', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
    await expect(service.listSent('u-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
