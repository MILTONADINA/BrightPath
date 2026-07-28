import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { NotificationTemplatesService } from './notification-templates.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from './notification.service';

describe('NotificationTemplatesService', () => {
  let service: NotificationTemplatesService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    message_templates: {
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
  };
  let notifications: { sendNotification: jest.Mock };

  beforeEach(async () => {
    prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't-1' }),
      },
      message_templates: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'tpl-1' }),
        update: jest.fn().mockResolvedValue({ id: 'tpl-1' }),
      },
    };
    notifications = {
      sendNotification: jest.fn().mockResolvedValue('sent'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationTemplatesService,
        { provide: PrismaService, useValue: prisma },
        { provide: NotificationService, useValue: notifications },
      ],
    }).compile();
    service = module.get(NotificationTemplatesService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('upsertTemplate', () => {
    it('creates a template stamped with the caller tenant when none exists', async () => {
      await service.upsertTemplate('u-1', {
        name: 'Welcome',
        channel: 'email',
        subject: 'Hi',
        body: 'Body',
      });
      const data = prisma.message_templates.create.mock.calls[0][0].data;
      expect(data.tenant_id).toBe('t-1');
      expect(data.name).toBe('Welcome');
      expect(data.channel).toEqual(['email']);
    });

    it('updates the existing template instead of duplicating', async () => {
      prisma.message_templates.findFirst.mockResolvedValueOnce({ id: 'tpl-9' });
      await service.upsertTemplate('u-1', {
        name: 'Welcome',
        channel: 'sms',
        body: 'Body',
      });
      expect(prisma.message_templates.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'tpl-9' } }),
      );
      expect(prisma.message_templates.create).not.toHaveBeenCalled();
    });

    it('throws when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.upsertTemplate('u-1', {
          name: 'x',
          channel: 'email',
          body: 'b',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('sendTest', () => {
    it('sends a self-targeted test notification on the chosen channel', async () => {
      const res = await service.sendTest('u-1', {
        channel: 'email',
        subject: 'Test',
        body: 'Hello',
      });
      expect(notifications.sendNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: 't-1',
          userId: 'u-1',
          channels: ['email'],
        }),
      );
      expect(res).toEqual({ success: true });
    });

    it('reports a failed test delivery honestly', async () => {
      notifications.sendNotification.mockResolvedValueOnce('failed');

      const res = await service.sendTest('u-1', {
        channel: 'sms',
        body: 'Hello',
      });

      expect(res).toEqual({ success: false });
    });

    it('falls back to push for unknown channels', async () => {
      await service.sendTest('u-1', { channel: 'whatsapp', body: 'Hello' });
      expect(notifications.sendNotification).toHaveBeenCalledWith(
        expect.objectContaining({ channels: ['push'] }),
      );
    });
  });
});
