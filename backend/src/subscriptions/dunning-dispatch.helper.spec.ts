import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { dispatchDunningNotifications } from './dunning-dispatch.helper';

const input = {
  tenantId: 'tenant-dunning',
  episodeAt: new Date('2026-08-01T00:00:00.000Z'),
  daysPastDue: 13,
  level: 'final_notice' as const,
  channels: ['email' as const],
  title: 'Tagged final notice',
  message: 'Tagged payment reminder',
};

function duplicateError() {
  return new Prisma.PrismaClientKnownRequestError('duplicate', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

/**
 * PENDING-MIGRATION-COVERAGE: dunning_dispatches @ 20260817014000_durable_dunning_dispatches.sql
 * INV-CONTRACT-008 / INV-VERIFY-023: this Prisma delegate models the desired
 * post-migration contract; it does not prove durable dispatch works in production.
 */
describe('dispatchDunningNotifications', () => {
  const logger = { error: jest.fn() } as unknown as Logger;

  it('keyset-pages every role row and deduplicates users across roles [PENDING MIGRATION — NOT DEPLOYED: dunning_dispatches]', async () => {
    const first = Array.from({ length: 100 }, (_, index) => ({
      id: `role-${String(index).padStart(3, '0')}`,
      user_id: `admin-${String(index).padStart(3, '0')}`,
    }));
    const tail = [
      { id: 'role-100', user_id: 'admin-099' },
      { id: 'role-101', user_id: 'admin-100' },
    ];
    const prisma = {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce(first)
          .mockResolvedValueOnce(tail),
      },
      dunning_dispatches: {
        create: jest
          .fn()
          .mockImplementation(({ data }) =>
            Promise.resolve({ id: `dispatch-${data.recipient_id}` }),
          ),
        findUnique: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const notifications = {
      sendNotification: jest.fn().mockResolvedValue('sent'),
    };

    await dispatchDunningNotifications(
      { prisma: prisma as any, notifications: notifications as any, logger },
      input,
    );

    expect(first).not.toHaveLength(0);
    expect(tail).not.toHaveLength(0);
    expect(prisma.user_roles.findMany).toHaveBeenCalledTimes(2);
    expect(prisma.user_roles.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ cursor: { id: 'role-099' }, skip: 1 }),
    );
    expect(notifications.sendNotification).toHaveBeenCalledTimes(101);
    expect(
      notifications.sendNotification.mock.calls.map(([arg]) => arg.userId),
    ).toContain('admin-100');
  });

  it('lets only the unique reservation winner dispatch concurrently [PENDING MIGRATION — NOT DEPLOYED: dunning_dispatches]', async () => {
    const prisma = {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'role-one', user_id: 'admin-one' }]),
      },
      dunning_dispatches: {
        create: jest.fn().mockRejectedValue(duplicateError()),
        findUnique: jest.fn().mockResolvedValue({
          id: 'dispatch-in-flight',
          status: 'dispatching',
          updated_at: new Date(),
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };
    const notifications = { sendNotification: jest.fn() };

    await dispatchDunningNotifications(
      { prisma: prisma as any, notifications: notifications as any, logger },
      input,
    );

    expect(notifications.sendNotification).not.toHaveBeenCalled();
    expect(prisma.dunning_dispatches.updateMany).toHaveBeenCalledTimes(1);
  });

  it('retries a failed dispatch and suppresses only after confirmed success [PENDING MIGRATION — NOT DEPLOYED: dunning_dispatches]', async () => {
    const prisma = {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'role-retry', user_id: 'admin-retry' }]),
      },
      dunning_dispatches: {
        create: jest
          .fn()
          .mockResolvedValueOnce({ id: 'dispatch-retry' })
          .mockRejectedValueOnce(duplicateError()),
        findUnique: jest.fn().mockResolvedValue({
          id: 'dispatch-retry',
          status: 'failed',
          updated_at: new Date(),
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const notifications = {
      sendNotification: jest
        .fn()
        .mockResolvedValueOnce('failed')
        .mockResolvedValueOnce('sent'),
    };
    const deps = {
      prisma: prisma as any,
      notifications: notifications as any,
      logger,
    };

    await dispatchDunningNotifications(deps, input);
    await dispatchDunningNotifications(deps, input);

    expect(notifications.sendNotification).toHaveBeenCalledTimes(2);
    const states = prisma.dunning_dispatches.updateMany.mock.calls
      .map(([arg]) => arg.data?.status)
      .filter(Boolean);
    expect(states).not.toHaveLength(0);
    expect(states).toContain('failed');
    expect(states).toContain('sent');
    // INV-TENANCY-001: the outcome writes (failed, then sent) and the retry
    // reservation are each predicated on the episode tenant.
    const wheres = prisma.dunning_dispatches.updateMany.mock.calls.map(
      ([arg]) => arg.where,
    );
    const outcomeWhere = {
      id: 'dispatch-retry',
      tenant_id: 'tenant-dunning',
      status: 'dispatching',
    };
    expect(wheres).toEqual([
      outcomeWhere,
      {
        id: 'dispatch-retry',
        tenant_id: 'tenant-dunning',
        OR: [
          { status: 'failed' },
          { status: 'dispatching', updated_at: { lt: expect.any(Date) } },
        ],
      },
      outcomeWhere,
    ]);
  });

  it('preserves idempotency after a confirmed sent dispatch [PENDING MIGRATION — NOT DEPLOYED: dunning_dispatches]', async () => {
    const prisma = {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'role-sent', user_id: 'admin-sent' }]),
      },
      dunning_dispatches: {
        create: jest.fn().mockRejectedValue(duplicateError()),
        findUnique: jest.fn().mockResolvedValue({
          id: 'dispatch-sent',
          status: 'sent',
          updated_at: new Date(),
        }),
        updateMany: jest.fn(),
      },
    };
    const notifications = { sendNotification: jest.fn() };

    await dispatchDunningNotifications(
      { prisma: prisma as any, notifications: notifications as any, logger },
      input,
    );

    expect(notifications.sendNotification).not.toHaveBeenCalled();
    expect(prisma.dunning_dispatches.updateMany).not.toHaveBeenCalled();
  });
});
