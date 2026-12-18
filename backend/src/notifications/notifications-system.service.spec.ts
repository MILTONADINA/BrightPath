import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { NotificationsSystemService } from './notifications-system.service';
import { PrismaService } from '../prisma/prisma.service';

const CREATED = new Date('2026-01-02T03:04:05.000Z');

function row(overrides: Record<string, unknown> = {}) {
  return {
    id: 'n-1',
    tenant_id: 't-1',
    subject: 'Maintenance window',
    body: 'The platform will be down at midnight.',
    link_url: 'https://example.test/status',
    read_at: null,
    metadata: { notification_type: 'maintenance', priority: 'urgent' },
    created_at: CREATED,
    ...overrides,
  };
}

describe('NotificationsSystemService', () => {
  let service: NotificationsSystemService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    notifications: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't-1' }),
      },
      notifications: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsSystemService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(NotificationsSystemService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('listSystem', () => {
    it('returns [] when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce(null);
      expect(await service.listSystem('u-1')).toEqual([]);
      expect(prisma.notifications.findMany).not.toHaveBeenCalled();
    });

    it('returns [] when the profile tenant is null', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
      expect(await service.listSystem('u-1')).toEqual([]);
    });

    it('tenant-scopes the query to system + recipient + not deleted', async () => {
      prisma.notifications.findMany.mockResolvedValueOnce([]);
      await service.listSystem('u-1');
      expect(prisma.notifications.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 't-1',
            recipient_id: 'u-1',
            type: 'system',
            deleted_at: null,
          },
          orderBy: { created_at: 'desc' },
          take: 100,
        }),
      );
    });

    it('maps a row and derives valid type/priority from metadata', async () => {
      prisma.notifications.findMany.mockResolvedValueOnce([row()]);
      const [n] = await service.listSystem('u-1');
      expect(n).toEqual({
        id: 'n-1',
        tenant_id: 't-1',
        title: 'Maintenance window',
        message: 'The platform will be down at midnight.',
        notification_type: 'maintenance',
        priority: 'urgent',
        is_read: false,
        expires_at: undefined,
        action_url: 'https://example.test/status',
        metadata: { notification_type: 'maintenance', priority: 'urgent' },
        created_at: CREATED.toISOString(),
      });
    });

    it('falls back to info/medium when metadata is absent or invalid', async () => {
      prisma.notifications.findMany.mockResolvedValueOnce([
        row({ metadata: { notification_type: 'bogus', priority: 'nope' } }),
        row({ id: 'n-2', metadata: null, link_url: null, tenant_id: null }),
      ]);
      const [a, b] = await service.listSystem('u-1');
      expect(a.notification_type).toBe('info');
      expect(a.priority).toBe('medium');
      expect(b.metadata).toEqual({});
      expect(b.action_url).toBeUndefined();
      expect(b.tenant_id).toBeUndefined();
    });

    it('ignores array metadata and reads is_read/expires_at', async () => {
      prisma.notifications.findMany.mockResolvedValueOnce([
        row({
          read_at: new Date(),
          metadata: ['not', 'an', 'object'],
        }),
        row({
          id: 'n-3',
          metadata: { expires_at: '2026-02-01T00:00:00.000Z' },
        }),
      ]);
      const [a, b] = await service.listSystem('u-1');
      expect(a.metadata).toEqual({});
      expect(a.is_read).toBe(true);
      expect(b.expires_at).toBe('2026-02-01T00:00:00.000Z');
    });
  });

  describe('markSystemRead', () => {
    it('throws NotFound when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
      await expect(service.markSystemRead('u-1', 'n-1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('throws NotFound when the notification is not owned', async () => {
      prisma.notifications.findFirst.mockResolvedValueOnce(null);
      await expect(service.markSystemRead('u-1', 'n-1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.notifications.update).not.toHaveBeenCalled();
    });

    it('returns the row without updating when already read', async () => {
      const read = row({ read_at: new Date() });
      prisma.notifications.findFirst.mockResolvedValueOnce(read);
      const res = await service.markSystemRead('u-1', 'n-1');
      expect(res.is_read).toBe(true);
      expect(prisma.notifications.update).not.toHaveBeenCalled();
    });

    it('sets read_at and returns the mapped row when unread', async () => {
      prisma.notifications.findFirst.mockResolvedValueOnce(row());
      prisma.notifications.update.mockResolvedValueOnce(
        row({ read_at: new Date() }),
      );
      const res = await service.markSystemRead('u-1', 'n-1');
      expect(prisma.notifications.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'n-1',
            tenant_id: 't-1',
            recipient_id: 'u-1',
            type: 'system',
            deleted_at: null,
          },
        }),
      );
      expect(prisma.notifications.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'n-1', tenant_id: 't-1', recipient_id: 'u-1' },
          data: { read_at: expect.any(Date) },
        }),
      );
      expect(res.is_read).toBe(true);
    });
  });
});
