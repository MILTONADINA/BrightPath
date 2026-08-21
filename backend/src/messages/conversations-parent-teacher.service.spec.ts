import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { ConversationsParentTeacherService } from './conversations-parent-teacher.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ConversationsParentTeacherService', () => {
  let service: ConversationsParentTeacherService;
  let prisma: {
    profiles: { findUnique: jest.Mock; findMany: jest.Mock };
    user_roles: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't-1' }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      user_roles: { findMany: jest.fn().mockResolvedValue([]) },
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

  describe('availableTeachers', () => {
    it('resolves teacher profiles scoped to the caller tenant', async () => {
      prisma.profiles.findMany.mockResolvedValueOnce([
        { id: 'teach-1', full_name: 'Jane Doe', email: 'jane@x.io' },
      ]);
      const res = await service.availableTeachers('u-1');
      expect(prisma.profiles.findMany).toHaveBeenCalledWith({
        where: {
          tenant_id: 't-1',
          users: {
            user_roles: { some: { tenant_id: 't-1', role: 'teacher' } },
          },
        },
        select: { id: true, full_name: true },
        take: 1000,
      });
      // R115: email is NOT returned (PII; @SkipRoles endpoint, name-only picker).
      expect(res).toEqual([
        {
          id: 'teach-1',
          first_name: 'Jane',
          last_name: 'Doe',
        },
      ]);
      const sel = prisma.profiles.findMany.mock.calls[0][0].select;
      expect(sel.email).toBeUndefined();
    });

    it('returns [] when no teachers exist', async () => {
      const res = await service.availableTeachers('u-1');
      expect(res).toEqual([]);
      expect(prisma.profiles.findMany).toHaveBeenCalledTimes(1);
    });

    it('handles null full_name with blank fallbacks', async () => {
      prisma.profiles.findMany.mockResolvedValueOnce([
        { id: 't-9', full_name: null },
      ]);
      const res = await service.availableTeachers('u-1');
      expect(res).toEqual([{ id: 't-9', first_name: '', last_name: '' }]);
    });

    it('INV-TRUTH-004 caps unique teachers instead of duplicate role rows', async () => {
      prisma.user_roles.findMany.mockResolvedValueOnce(
        Array.from({ length: 1000 }, () => ({ user_id: 'teach-1' })),
      );
      prisma.profiles.findMany.mockImplementationOnce(async (args) =>
        args.where?.users
          ? [
              { id: 'teach-1', full_name: 'Jane One' },
              { id: 'teach-2', full_name: 'John Two' },
            ]
          : [{ id: 'teach-1', full_name: 'Jane One' }],
      );

      const res = await service.availableTeachers('u-1');

      expect(res.map((teacher) => teacher.id)).toEqual(['teach-1', 'teach-2']);
    });

    it('throws when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce(null);
      await expect(service.availableTeachers('u-1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });
  });

  describe('markRead / closeConversation', () => {
    it('acknowledges read for a tenant-scoped caller', async () => {
      await expect(service.markRead('u-1')).resolves.toEqual({ success: true });
    });

    it('acknowledges close for a tenant-scoped caller', async () => {
      await expect(service.closeConversation('u-1')).resolves.toEqual({
        success: true,
      });
    });

    it('throws on close when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce(null);
      await expect(service.closeConversation('u-1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });
  });
});
