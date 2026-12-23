import { Logger } from '@nestjs/common';
import { dispatchDunningNotifications } from './dunning-dispatch.helper';

const input = {
  tenantId: 't1',
  episodeAt: new Date('2026-08-01T00:00:00.000Z'),
  daysPastDue: 13,
  level: 'warning' as const,
  channels: ['email' as const],
  title: 'Overdue',
  message: 'Please pay',
};

function setup(over: { create?: jest.Mock; send?: jest.Mock } = {}) {
  const prisma = {
    user_roles: {
      findMany: jest.fn().mockResolvedValue([{ id: 'r1', user_id: 'admin-1' }]),
    },
    dunning_dispatches: {
      create: over.create ?? jest.fn().mockResolvedValue({ id: 'disp-1' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findUnique: jest.fn(),
    },
  };
  const notifications = {
    sendNotification: over.send ?? jest.fn().mockResolvedValue('sent'),
  };
  const logger = { error: jest.fn() };
  const run = () =>
    dispatchDunningNotifications(
      { prisma, notifications, logger: logger as unknown as Logger } as never,
      input,
    );
  return { prisma, notifications, logger, run };
}

describe('dispatchDunningNotifications failure handling', () => {
  it('a reservation failure that is not a duplicate is logged per recipient, sends nothing and writes no status', async () => {
    const s = setup({
      create: jest.fn().mockRejectedValue(new Error('connection reset')),
    });
    await expect(s.run()).resolves.toBeUndefined();
    expect(s.notifications.sendNotification).not.toHaveBeenCalled();
    expect(s.prisma.dunning_dispatches.updateMany).not.toHaveBeenCalled();
    expect(s.logger.error).toHaveBeenCalledWith(
      expect.stringContaining('admin-1: connection reset'),
    );
  });

  it('a delivery that throws marks the reserved dispatch failed with the error and keeps going', async () => {
    const s = setup({
      send: jest.fn().mockRejectedValue(new Error('smtp 550')),
    });
    await expect(s.run()).resolves.toBeUndefined();
    expect(s.prisma.dunning_dispatches.updateMany).toHaveBeenCalledWith({
      where: { id: 'disp-1', tenant_id: 't1', status: 'dispatching' },
      data: expect.objectContaining({
        status: 'failed',
        last_error: 'smtp 550',
      }),
    });
    expect(s.logger.error).toHaveBeenCalledWith(
      expect.stringContaining('smtp 550'),
    );
  });

  it('a non-Error rejection is recorded as its string form', async () => {
    const s = setup({ send: jest.fn().mockRejectedValue('boom') });
    await s.run();
    expect(
      s.prisma.dunning_dispatches.updateMany.mock.calls[0][0].data.last_error,
    ).toBe('boom');
  });

  it('a non-delivered outcome is recorded as failed with the outcome, and a delivered one as sent', async () => {
    const failed = setup({ send: jest.fn().mockResolvedValue('skipped') });
    await failed.run();
    expect(
      failed.prisma.dunning_dispatches.updateMany.mock.calls[0][0].data,
    ).toMatchObject({
      status: 'failed',
      last_error: 'Delivery outcome: skipped',
      sent_at: null,
    });
    const ok = setup();
    await ok.run();
    expect(
      ok.prisma.dunning_dispatches.updateMany.mock.calls[0][0].data,
    ).toMatchObject({ status: 'sent', last_error: null });
    expect(ok.notifications.sendNotification.mock.calls[0][0]).toMatchObject({
      type: 'warning',
      tenantId: 't1',
      userId: 'admin-1',
    });
  });
});
