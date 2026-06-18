import { Test, TestingModule } from '@nestjs/testing';
import { CommunicationBroadcastDispatchService } from './communication-broadcast-dispatch.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';

const T = 'tenant-1';

describe('CommunicationBroadcastDispatchService', () => {
  let service: CommunicationBroadcastDispatchService;
  let prisma: {
    profiles: { findMany: jest.Mock };
    user_roles: { findMany: jest.Mock };
    broadcast_logs: { create: jest.Mock; findFirst: jest.Mock };
  };
  let notifications: { createBulkNotifications: jest.Mock };

  beforeEach(async () => {
    prisma = {
      profiles: { findMany: jest.fn().mockResolvedValue([]) },
      user_roles: { findMany: jest.fn().mockResolvedValue([]) },
      broadcast_logs: {
        create: jest.fn().mockResolvedValue({ id: 'b-1' }),
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    notifications = {
      createBulkNotifications: jest.fn().mockResolvedValue(undefined),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommunicationBroadcastDispatchService,
        { provide: PrismaService, useValue: prisma },
        { provide: NotificationService, useValue: notifications },
      ],
    }).compile();
    service = module.get(CommunicationBroadcastDispatchService);
  });

  afterEach(() => jest.clearAllMocks());

  it('fails closed without a tenant (no log, no dispatch)', async () => {
    const res = await service.dispatch({
      tenant_id: '',
      sender_id: 's-1',
      message: 'hi',
      recipient_type: 'all',
    });
    expect(res).toEqual({ id: null, status: 'failed', recipientCount: 0 });
    expect(prisma.broadcast_logs.create).not.toHaveBeenCalled();
    expect(notifications.createBulkNotifications).not.toHaveBeenCalled();
  });

  it('type=all dispatches to every tenant profile + logs (tenant-scoped)', async () => {
    prisma.profiles.findMany.mockResolvedValueOnce([
      { id: 'u-1' },
      { id: 'u-2' },
    ]);
    const res = await service.dispatch({
      tenant_id: T,
      sender_id: 's-1',
      message: 'hello',
      recipient_type: 'all',
    });
    expect(prisma.profiles.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: T,
    });
    // forwards the JWT tenant to the (re-validating) notification service
    const [items, tenantArg] =
      notifications.createBulkNotifications.mock.calls[0];
    expect(tenantArg).toBe(T);
    expect(items).toHaveLength(2);
    expect(prisma.broadcast_logs.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: T,
      recipient_count: 2,
      // queued, not confirmed delivered — see the persist-before-deliver test
      sent_count: 0,
      initiated_by: 's-1',
    });
    expect(res).toEqual({ id: 'b-1', status: 'queued', recipientCount: 2 });
  });

  it('records recipient_count but NOT sent_count before delivery is confirmed (R7-18)', async () => {
    prisma.profiles.findMany.mockResolvedValueOnce([
      { id: 'u-1' },
      { id: 'u-2' },
      { id: 'u-3' },
    ]);
    const res = await service.dispatch({
      tenant_id: T,
      sender_id: 's-1',
      message: 'hello',
      recipient_type: 'all',
    });
    const { data } = prisma.broadcast_logs.create.mock.calls[0][0];
    // audience is recorded...
    expect(data.recipient_count).toBe(3);
    // ...but delivery is fan-out-and-forget, so we must not claim a send count
    // (createBulkNotifications returns void and swallows per-recipient failures)
    expect(data.sent_count).toBe(0);
    expect(data.sent_at).toBeNull();
    // and the caller is told it is queued, not sent
    expect(res.status).toBe('queued');
    expect(res.recipientCount).toBe(3);
  });

  it('type=role resolves user ids from tenant-scoped user_roles', async () => {
    prisma.user_roles.findMany.mockResolvedValueOnce([
      { user_id: 'u-1' },
      { user_id: 'u-1' },
      { user_id: 'u-3' },
    ]);
    await service.dispatch({
      tenant_id: T,
      sender_id: 's-1',
      message: 'hi',
      recipient_type: 'role',
      filter_ids: ['teacher'],
    });
    expect(prisma.user_roles.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: T,
      role: { in: ['teacher'] },
    });
    expect(
      prisma.broadcast_logs.create.mock.calls[0][0].data.recipient_count,
    ).toBe(2);
  });

  it('idempotency: a recent matching log short-circuits (no 2nd fan-out or log)', async () => {
    prisma.broadcast_logs.findFirst.mockResolvedValueOnce({
      id: 'b-existing',
      recipient_count: 7,
    });
    const res = await service.dispatch({
      tenant_id: T,
      sender_id: 's-1',
      message: 'hello',
      recipient_type: 'all',
    });
    // dedup keyed on tenant + type + content + initiator within a 60s window
    expect(
      prisma.broadcast_logs.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: T,
      broadcast_type: 'all',
      content: 'hello',
      initiated_by: 's-1',
    });
    expect(
      prisma.broadcast_logs.findFirst.mock.calls[0][0].where.created_at.gte,
    ).toBeInstanceOf(Date);
    // returns the existing log; no 2nd dispatch or log row
    expect(res).toEqual({
      id: 'b-existing',
      status: 'queued',
      recipientCount: 7,
    });
    expect(prisma.profiles.findMany).not.toHaveBeenCalled();
    expect(notifications.createBulkNotifications).not.toHaveBeenCalled();
    expect(prisma.broadcast_logs.create).not.toHaveBeenCalled();
  });

  it('explicit ids path de-dups and logs even with no profiles match', async () => {
    const res = await service.dispatch({
      tenant_id: T,
      sender_id: 's-1',
      message: 'hi',
      recipient_type: 'individual',
      filter_ids: ['u-9', 'u-9'],
    });
    expect(notifications.createBulkNotifications.mock.calls[0][0]).toHaveLength(
      1,
    );
    expect(res.status).toBe('queued');
  });
});
