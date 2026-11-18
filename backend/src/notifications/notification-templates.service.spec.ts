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
      findMany: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
    };
    $queryRaw: jest.Mock;
    $executeRaw: jest.Mock;
    $transaction: jest.Mock;
  };
  let notifications: { sendNotification: jest.Mock };

  beforeEach(async () => {
    prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't-1' }),
      },
      message_templates: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue({ id: 'tpl-1' }),
        update: jest.fn().mockResolvedValue({ id: 'tpl-1' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $queryRaw: jest.fn().mockResolvedValue([{ locked: true }]),
      $executeRaw: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation(
      async (work: (tx: typeof prisma) => unknown) => work(prisma),
    );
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
      prisma.message_templates.findFirst
        .mockResolvedValueOnce({ id: 'tpl-9' })
        .mockResolvedValueOnce({ id: 'tpl-9', category: 'notification' });
      await service.upsertTemplate('u-1', {
        name: 'Welcome',
        channel: 'sms',
        body: 'Body',
      });
      expect(prisma.message_templates.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'tpl-9',
            tenant_id: 't-1',
            category: 'notification',
          },
        }),
      );
      expect(prisma.message_templates.create).not.toHaveBeenCalled();
    });

    it('never selects or overwrites a finance template with the same name', async () => {
      const financeTemplate = {
        id: 'finance-template',
        tenant_id: 't-1',
        name: 'Fee reminder',
        category: 'finance',
        body: 'Pay invoice {{invoice}}',
      };
      prisma.message_templates.findFirst.mockImplementation(
        async ({ where }: any) =>
          where.category === 'notification' ? null : financeTemplate,
      );
      prisma.message_templates.create.mockResolvedValueOnce({
        id: 'notification-template',
        category: 'notification',
      });

      await expect(
        service.upsertTemplate('u-1', {
          name: 'Fee reminder',
          channel: 'email',
          body: 'Class reminder',
        }),
      ).resolves.toMatchObject({ id: 'notification-template' });

      expect(prisma.message_templates.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ category: 'notification' }),
        }),
      );
      expect(prisma.message_templates.updateMany).not.toHaveBeenCalled();
      expect(financeTemplate.body).toBe('Pay invoice {{invoice}}');
    });

    it('database-serializes concurrent saves to one notification row', async () => {
      let row: any = null;
      let tail = Promise.resolve();
      prisma.$transaction.mockImplementation(
        (work: (tx: typeof prisma) => unknown) => {
          const run = tail.then(() => work(prisma));
          tail = run.then(
            () => undefined,
            () => undefined,
          );
          return run;
        },
      );
      prisma.message_templates.findFirst.mockImplementation(
        async (args: any) =>
          args.select ? (row ? { id: row.id } : null) : row,
      );
      prisma.message_templates.create.mockImplementation(
        async ({ data }: any) => {
          row = { id: 'winner', created_at: new Date(), ...data };
          return row;
        },
      );
      prisma.message_templates.updateMany.mockImplementation(
        async ({ data }: any) => {
          row = { ...row, ...data };
          return { count: 1 };
        },
      );

      const results = await Promise.all([
        service.upsertTemplate('u-1', {
          name: 'Welcome',
          channel: 'email',
          body: 'One',
        }),
        service.upsertTemplate('u-1', {
          name: 'welcome',
          channel: 'sms',
          body: 'Two',
        }),
      ]);

      expect(results.map((result) => result.id)).toEqual(['winner', 'winner']);
      expect(prisma.message_templates.create).toHaveBeenCalledTimes(1);
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(2);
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

    it('SEC-F2 a test send is route-originated: attributed to the caller, never a system send', async () => {
      await service.sendTest('u-1', { channel: 'sms', body: 'Hello' });
      expect(notifications.sendNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'u-1',
          channels: ['sms'],
          sender: { actorId: 'u-1' },
        }),
      );
    });

    it('falls back to push for unknown channels', async () => {
      await service.sendTest('u-1', { channel: 'whatsapp', body: 'Hello' });
      expect(notifications.sendNotification).toHaveBeenCalledWith(
        expect.objectContaining({ channels: ['push'] }),
      );
    });
  });

  describe('listTemplates', () => {
    it('lists only active notification templates in the caller tenant', async () => {
      prisma.message_templates.findMany.mockResolvedValueOnce([
        { id: 'tpl-1', name: 'Welcome', channel: ['email'], body: 'Hello' },
      ]);

      const result = await service.listTemplates('u-1');

      expect(prisma.message_templates.findMany).toHaveBeenCalledWith({
        where: {
          tenant_id: 't-1',
          category: 'notification',
          is_active: true,
        },
        orderBy: { name: 'asc' },
        take: 100,
        select: {
          id: true,
          name: true,
          channel: true,
          subject: true,
          body: true,
        },
      });
      expect(result).toHaveLength(1);
    });

    it('fails closed when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });

      await expect(service.listTemplates('u-1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(prisma.message_templates.findMany).not.toHaveBeenCalled();
    });
  });
});
