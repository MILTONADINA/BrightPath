import { ConfigService } from '@nestjs/config';
import { NotificationPushAdmission } from './notification-push-admission.helper';
import { double } from './push-admission.spec-helper';
import { NotificationDeviceTokensService } from './notification-device-tokens.service';
import {
  NotificationPushService,
  type Notification,
} from './notification-push.service';
import {
  bindingMayWake,
  isMinimumContent,
  type DeviceBinding,
} from '../common/custody/push-wake-hint.helper';
import {
  EMPTY_PUSH_DELIVERY_STATE,
  applyPushDeliveryEvent,
  describePushDelivery,
  type PushDeliveryEvent,
} from '../common/custody/push-delivery-state.helper';

/** Credited proofs for BP-PUSH-WAKE-001 (one title per row). Only firebase-admin and Prisma are faked. */
const sendEach = jest.fn();
jest.mock('firebase-admin', () => ({
  apps: [{}],
  messaging: () => ({ sendEachForMulticast: (m: unknown) => sendEach(m) }),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const note: Notification = {
  id: 'n-1',
  tenantId: TENANT,
  userId: 'user-a',
  title: 'Grade posted for Ama Mensah',
  message: 'Maths 91%',
  type: 'info',
  category: 'grade',
  channels: ['push'],
  data: { studentName: 'Ama Mensah', tenantId: TENANT },
  read: false,
  createdAt: new Date('2026-11-10T00:00:00Z'),
};

function build(tokens: string[]) {
  const removed: string[][] = [];
  const prisma = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
    },
  };
  const store = new NotificationDeviceTokensService(prisma as never);
  jest.spyOn(store, 'getDeviceTokens').mockResolvedValue(tokens);
  jest
    .spyOn(store, 'removeDeviceTokens')
    .mockImplementation(async (_u, t) => void removed.push(t));
  const admission = double(NotificationPushAdmission, {
    admit: jest.fn().mockResolvedValue(true),
  });
  const config = new ConfigService({});
  const push = new NotificationPushService(config, store, admission);
  push.fcmEnabled = true;
  return { push, removed };
}

describe('BP-PUSH-WAKE-001 push wake credited rows', () => {
  beforeEach(() => sendEach.mockReset());
  const t = (s: number) => new Date(Date.UTC(2026, 10, 10, 0, 0, s));
  const run = (events: PushDeliveryEvent[]) =>
    events.reduce(applyPushDeliveryEvent, EMPTY_PUSH_DELIVERY_STATE);

  it('BP-PUSH-WAKE-001 FR-027: the multicast payload carries only kind, category and an opaque id, never learner or message content', async () => {
    sendEach.mockResolvedValue({
      successCount: 1,
      failureCount: 0,
      responses: [{}],
    });
    const { push } = build(['tk-1']);
    await push.sendPushNotification(note);
    const message = sendEach.mock.calls[0][0] as {
      data: Record<string, string>;
      notification?: unknown;
      tokens: string[];
    };
    expect(message.data).toEqual({
      kind: 'wake',
      category: 'grade',
      notificationId: 'n-1',
    });
    expect(isMinimumContent(message.data)).toBe(true);
    expect(message.notification).toBeUndefined();
    expect(JSON.stringify(message)).not.toMatch(/Ama|Maths|91%|11111111/);
  });

  it('BP-PUSH-WAKE-001 FR-028: only the exact principal, tenant and environment binding wakes and provider invalid-token feedback removes the binding', async () => {
    const binding: DeviceBinding = {
      principalId: 'p1',
      tenantId: 't1',
      environment: 'staging',
      unbound: false,
    };
    const target = {
      principalId: 'p1',
      tenantId: 't1',
      environment: 'staging',
    };
    expect(bindingMayWake(binding, target)).toBe(true);
    expect(bindingMayWake(binding, { ...target, tenantId: 't2' })).toBe(false);
    expect(
      bindingMayWake(binding, { ...target, environment: 'production' }),
    ).toBe(false);
    expect(bindingMayWake({ ...binding, unbound: true }, target)).toBe(false);

    sendEach.mockResolvedValue({
      successCount: 1,
      failureCount: 2,
      responses: [
        {},
        { error: { code: 'messaging/registration-token-not-registered' } },
        { error: { code: 'messaging/internal-error' } },
      ],
    });
    const { push, removed } = build(['tk-ok', 'tk-dead', 'tk-flaky']);
    await push.sendPushNotification(note);
    expect(removed).toEqual([['tk-dead']]);
  });

  it('BP-PUSH-WAKE-001 FR-029: provider accepted, device woke and authenticated read are separate states and a failed send is never recorded as delivered', async () => {
    expect(
      describePushDelivery(run([{ kind: 'PROVIDER_ACCEPTED', at: t(1) }]))
        .label,
    ).toBe('PROVIDER_ACCEPTED');
    expect(
      describePushDelivery(
        run([
          { kind: 'AUTHENTICATED_READ', at: t(2), principalEligible: true },
        ]),
      ),
    ).toMatchObject({
      providerAccepted: false,
      woke: false,
      read: true,
    });
    const revoked = run([
      { kind: 'DEVICE_WOKE', at: t(3) },
      { kind: 'AUTHENTICATED_READ', at: t(4), principalEligible: false },
    ]);
    expect(describePushDelivery(revoked)).toMatchObject({
      woke: true,
      read: false,
    });
    expect(
      run([
        { kind: 'DEVICE_WOKE', at: t(9) },
        { kind: 'DEVICE_WOKE', at: t(5) },
      ]).wokeAt,
    ).toEqual(t(5));

    sendEach.mockResolvedValue({
      successCount: 0,
      failureCount: 1,
      responses: [{ error: { code: 'messaging/internal-error' } }],
    });
    const { push } = build(['tk-1']);
    await expect(push.sendPushNotification(note)).rejects.toThrow(
      /delivered to 0 of 1/,
    );
    sendEach.mockRejectedValue(new Error('provider outage'));
    await expect(push.sendPushNotification(note)).rejects.toThrow(
      'provider outage',
    );
  });
});
