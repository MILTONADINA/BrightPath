import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { ConversationsParentTeacherService } from './conversations-parent-teacher.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ConversationsParentTeacherService', () => {
  let service: ConversationsParentTeacherService;
  let prisma: { profiles: { findUnique: jest.Mock } };

  beforeEach(async () => {
    prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't-1' }),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConversationsParentTeacherService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(ConversationsParentTeacherService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('listParentTeacher', () => {
    it('returns an empty list for a tenant-scoped caller', async () => {
      const res = await service.listParentTeacher('u-1');
      expect(res).toEqual([]);
      expect(prisma.profiles.findUnique).toHaveBeenCalledWith({
        where: { id: 'u-1' },
        select: { tenant_id: true },
      });
    });

    it('throws when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce(null);
      await expect(service.listParentTeacher('u-1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('throws when the profile has a null tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
      await expect(service.listParentTeacher('u-1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });
  });

  describe('unreadCount', () => {
    it('returns zero for a tenant-scoped caller', async () => {
      const res = await service.unreadCount('u-1');
      expect(res).toEqual({ count: 0 });
    });

    it('throws when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce(null);
      await expect(service.unreadCount('u-1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });
  });
});
