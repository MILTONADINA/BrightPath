import { Test, TestingModule } from '@nestjs/testing';
import { NotificationTriggersService } from './notification-triggers.service';
import { NotificationDeliveryService } from './notification-delivery.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * CROSS-TENANT suite for NotificationTriggersService.createBulkNotifications.
 *
 * The authenticated bulk endpoint accepts a caller-supplied array in which BOTH
 * `tenant_id` and `user_id` are attacker-controlled. Prisma runs as service_role
 * and bypasses RLS, so the membership pre-check in this method — a
 * `profiles.findMany` scoped by `tenant_id` — is the only thing that stops an
 * admin of tenant A from:
 *   - pushing notifications to users of tenant B (foreign delivery), and
 *   - stamping someone else's tenant_id onto rows in their own tenant (spoof).
 *
 * These tests pin that filter, and pin that the fan-out policy (preferences +
 * explicit channel opt-outs) is the one loaded for the surviving audience.
 */
describe('NotificationTriggersService — bulk fan-out tenant isolation', () => {
  const TENANT = 'tenant-1';

  let service: NotificationTriggersService;
  let sendNotification: jest.Mock;
  let profilesFindMany: jest.Mock;
  let prefsFindMany: jest.Mock;
  let optInsFindMany: jest.Mock;

  const note = (over: Record<string, unknown> = {}) => ({
    tenant_id: TENANT,
    user_id: 'u1',
    title: 'Title',
    message: 'Body',
    ...over,
  });

  beforeEach(async () => {
    sendNotification = jest.fn().mockResolvedValue('sent');
    profilesFindMany = jest.fn().mockResolvedValue([]);
    prefsFindMany = jest.fn().mockResolvedValue([]);
    optInsFindMany = jest.fn().mockResolvedValue([]);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationTriggersService,
        {
          provide: PrismaService,
          useValue: {
            profiles: { findMany: profilesFindMany },
            notification_preferences: { findMany: prefsFindMany },
            message_opt_ins: { findMany: optInsFindMany },
          },
        },
        {
          provide: NotificationDeliveryService,
          useValue: { sendNotification },
        },
      ],
    }).compile();

    service = module.get(NotificationTriggersService);
  });

  afterEach(() => jest.clearAllMocks());

  it('resolves recipient membership with a tenant-scoped, de-duplicated lookup', async () => {
    profilesFindMany.mockResolvedValue([{ id: 'u1' }, { id: 'u2' }]);

    await service.createBulkNotifications(
      [
        note({ user_id: 'u1' }),
        note({ user_id: 'u2' }),
        note({ user_id: 'u1' }), // same recipient twice → one id in the in-list
      ],
      TENANT,
    );

    // tenant_id in the WHERE is the whole isolation story on the Prisma path.
    expect(profilesFindMany).toHaveBeenCalledWith({
      where: { id: { in: ['u1', 'u2'] }, tenant_id: TENANT },
      select: { id: true },
      take: 2,
    });
  });

  it('drops recipients who are not members of the caller tenant', async () => {
    profilesFindMany.mockResolvedValue([{ id: 'u1' }]); // 'outsider' is not in-tenant

    await service.createBulkNotifications(
      [
        note({ user_id: 'u1', title: 'Mine' }),
        note({ user_id: 'outsider', title: 'Leak' }),
      ],
      TENANT,
    );

    expect(sendNotification).toHaveBeenCalledTimes(1);
    expect(sendNotification.mock.calls[0][0]).toMatchObject({
      userId: 'u1',
      title: 'Mine',
    });
    // No delivery attempt whatsoever for the foreign user.
    expect(
      sendNotification.mock.calls.some(
        (c: unknown[]) => (c[0] as { userId: string }).userId === 'outsider',
      ),
    ).toBe(false);
  });

  it('overwrites a spoofed tenant_id with the authenticated caller tenant', async () => {
    profilesFindMany.mockResolvedValue([{ id: 'u1' }]);

    await service.createBulkNotifications(
      [note({ user_id: 'u1', tenant_id: 'tenant-victim' })],
      TENANT,
    );

    expect(sendNotification).toHaveBeenCalledTimes(1);
    expect(sendNotification.mock.calls[0][0].tenantId).toBe(TENANT);
  });

  it('delivers nothing and queries nothing when every recipient is foreign', async () => {
    profilesFindMany.mockResolvedValue([]); // no id matched in this tenant

    await service.createBulkNotifications(
      [note({ user_id: 'outsider-1' }), note({ user_id: 'outsider-2' })],
      TENANT,
    );

    expect(sendNotification).not.toHaveBeenCalled();
    // Audience collapsed to empty → the fan-out policy load short-circuits.
    expect(prefsFindMany).not.toHaveBeenCalled();
    expect(optInsFindMany).not.toHaveBeenCalled();
  });

  it('skips the membership query entirely for an empty batch', async () => {
    await service.createBulkNotifications([], TENANT);

    expect(profilesFindMany).not.toHaveBeenCalled();
    expect(sendNotification).not.toHaveBeenCalled();
  });

  it('forwards each surviving recipient their own prefs row and explicit opt-outs', async () => {
    profilesFindMany.mockResolvedValue([{ id: 'u1' }, { id: 'u2' }]);
    const u1Prefs = { user_id: 'u1', grade_notifications: true };
    prefsFindMany.mockResolvedValue([u1Prefs]);
    optInsFindMany.mockResolvedValue([{ user_id: 'u1', channel: 'push' }]);

    await service.createBulkNotifications(
      [note({ user_id: 'u1' }), note({ user_id: 'u2' })],
      TENANT,
    );

    const byUser = new Map<string, unknown[]>(
      sendNotification.mock.calls.map((c: unknown[]) => [
        (c[0] as { userId: string }).userId,
        c,
      ]),
    );
    // u1 has a prefs row and an opted-out push channel — both must travel with
    // the send, otherwise the opt-out switch is write-only.
    expect(byUser.get('u1')?.[1]).toBe(u1Prefs);
    expect(byUser.get('u1')?.[2]).toEqual(new Set(['push']));
    // u2 has neither: null (defaults) rather than "unset" (which would re-query).
    expect(byUser.get('u2')?.[1]).toBeNull();
    expect(byUser.get('u2')?.[2]).toEqual(new Set());
  });

  it('defaults type to info, keeps an explicit type, and pushes the metadata payload', async () => {
    profilesFindMany.mockResolvedValue([{ id: 'u1' }, { id: 'u2' }]);

    await service.createBulkNotifications(
      [
        note({ user_id: 'u1', category: 'grade', metadata: { assessment: 'a1' } }), // prettier-ignore
        note({ user_id: 'u2', type: 'warning' }),
      ],
      TENANT,
    );

    expect(sendNotification.mock.calls[0][0]).toMatchObject({
      type: 'info',
      category: 'grade',
      channels: ['push'],
      data: { assessment: 'a1' },
    });
    expect(sendNotification.mock.calls[1][0].type).toBe('warning');
  });

  it('keeps per-notification tenant ids on the internal (un-tenanted) path', async () => {
    await service.createBulkNotifications([
      note({ user_id: 'u1', tenant_id: 'tenant-a' }),
      note({ user_id: 'u2', tenant_id: 'tenant-b' }),
    ]);

    // No caller tenant → no membership filter to apply (system callers only).
    expect(profilesFindMany).not.toHaveBeenCalled();
    expect(sendNotification.mock.calls.map((c: unknown[]) => (c[0] as { tenantId: string }).tenantId)).toEqual(['tenant-a', 'tenant-b']); // prettier-ignore
  });

  it('does not abort the batch when one recipient delivery rejects', async () => {
    profilesFindMany.mockResolvedValue([{ id: 'u1' }, { id: 'u2' }]);
    sendNotification
      .mockRejectedValueOnce(new Error('FCM down'))
      .mockResolvedValueOnce('sent');

    await expect(
      service.createBulkNotifications(
        [note({ user_id: 'u1' }), note({ user_id: 'u2' })],
        TENANT,
      ),
    ).resolves.toBeUndefined();

    expect(sendNotification).toHaveBeenCalledTimes(2);
  });
});
