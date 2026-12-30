/**
 * Feature 09 FR-021/FR-022, P5-36: the SMS, WhatsApp and push practice
 * stand-ins. Each is off unless the runtime is not release restricted and its
 * own setting is exactly `true`, and none reports a send or a delivery.
 */
import { NotificationPushService } from '../notifications/notification-push.service';
import type { Notification } from '../notifications/notification-push.service';
import {
  PRACTICE_ONLY_NOT_SENT,
  PracticeSmsAdapter,
  PUSH_PRACTICE_SETTING,
  SMS_PRACTICE_SETTING,
  WHATSAPP_PRACTICE_SETTING,
  channelPracticeOn,
} from './channel-practice.helper';
import { dispatchThroughAdapter } from './sms/sms-provider-adapter';
import { SmsSenderService } from './sms/sms-sender.service';
import {
  WHATSAPP_DISPATCH_DISABLED,
  whatsAppDispatchAdapterFor,
} from './whatsapp/whatsapp-dispatch.adapter';

jest.mock('./sms/sms-budget-lock.helper', () => ({
  withSmsBudgetLock: jest.fn(
    (prisma: unknown, _t, _s, _e, work: (tx: unknown) => unknown) =>
      work(prisma),
  ),
}));
jest.mock('./sms/sms-dispatch-governance.helper', () => ({
  authorizeSmsDispatch: jest.fn().mockResolvedValue({ governed: false }),
}));

const SETTINGS = [
  SMS_PRACTICE_SETTING,
  WHATSAPP_PRACTICE_SETTING,
  PUSH_PRACTICE_SETTING,
];
const RESTRICTED: Record<string, string | undefined>[] = [
  { NODE_ENV: 'production' },
  {},
  { NODE_ENV: 'test', VERCEL: '1' },
  { NODE_ENV: 'development', VERCEL_ENV: 'preview' },
];

afterEach(() => {
  for (const name of SETTINGS) delete process.env[name];
});

describe('channel practice settings', () => {
  it.each(SETTINGS)('%s turns practice on only with exactly true', (name) => {
    expect(channelPracticeOn({ NODE_ENV: 'test', [name]: 'true' }, name)).toBe(
      true,
    );
    for (const value of [undefined, '', 'TRUE', '1', 'yes']) {
      expect(channelPracticeOn({ NODE_ENV: 'test', [name]: value }, name)).toBe(
        false,
      );
    }
  });

  it.each(RESTRICTED)('stays off in a release-restricted runtime %j', (env) => {
    for (const name of SETTINGS) {
      expect(channelPracticeOn({ ...env, [name]: 'true' }, name)).toBe(false);
    }
  });
});

describe('SMS practice', () => {
  it('commits no provider acceptance', async () => {
    const create = jest.fn();
    const outcome = await dispatchThroughAdapter(
      { communication_provider_acceptances: { create } } as never,
      new PracticeSmsAdapter(),
      { tenantId: 'tenant-a', phone: '+254700000000', message: 'hello' },
    );
    expect(outcome.accepted).toBe(false);
    expect(outcome.recorded).toBe(false);
    expect(outcome.statusText).toBe(PRACTICE_ONLY_NOT_SENT);
    expect(create).not.toHaveBeenCalled();
  });

  function sender() {
    const broadcast = jest.fn().mockResolvedValue({});
    const incrementUsage = jest.fn();
    const service = new SmsSenderService(
      { broadcast_logs: { create: broadcast } } as never,
      { incrementUsage } as never,
      { check: jest.fn().mockResolvedValue({ run: true }) } as never,
    );
    service.africastalking = null;
    return { service, broadcast, incrementUsage };
  }
  const recipients = [{ phone: '+254700000000', name: 'a' }];

  it('a practised direct send is never a success, a sent row or usage', async () => {
    process.env[SMS_PRACTICE_SETTING] = 'true';
    const { service, broadcast, incrementUsage } = sender();
    const results = await service.sendSms(
      recipients,
      'hello',
      undefined,
      'tenant-a',
    );
    expect(results).toEqual([
      { success: false, error: PRACTICE_ONLY_NOT_SENT },
    ]);
    expect(broadcast.mock.calls[0][0].data).toMatchObject({
      sent_count: 0,
      delivered_count: 0,
    });
    expect(incrementUsage).not.toHaveBeenCalled();
  });

  it('a configured provider still meets its admission, never the stand-in', async () => {
    process.env[SMS_PRACTICE_SETTING] = 'true';
    const { service, broadcast } = sender();
    const send = jest.fn();
    service.africastalking = { SMS: { send } };
    await expect(service.sendSms(recipients, 'hello')).rejects.toMatchObject({
      code: 'PROVIDER.OPERATION.NOT_ADMITTED',
    });
    expect(send).not.toHaveBeenCalled();
    expect(broadcast).not.toHaveBeenCalled();
  });
});

describe('WhatsApp practice', () => {
  const request = {
    tenantId: 'tenant-a',
    communicationId: 'c',
    accountId: null,
    recipientCount: 1,
  };

  it('refuses with practice copy and returns no provider message id', async () => {
    await expect(
      whatsAppDispatchAdapterFor({
        NODE_ENV: 'test',
        [WHATSAPP_PRACTICE_SETTING]: 'true',
      }).dispatch(request),
    ).rejects.toMatchObject({
      response: {
        code: WHATSAPP_DISPATCH_DISABLED,
        message: 'Practice only: no WhatsApp message was sent',
      },
    });
  });

  it('is the disabled adapter in a release-restricted runtime', async () => {
    await expect(
      whatsAppDispatchAdapterFor({
        NODE_ENV: 'production',
        [WHATSAPP_PRACTICE_SETTING]: 'true',
      }).dispatch(request),
    ).rejects.toMatchObject({
      response: { message: 'WhatsApp draft dispatch is not available' },
    });
  });
});

describe('push practice', () => {
  const push = () =>
    new NotificationPushService(
      { get: () => undefined } as never,
      {} as never,
    ).sendPushNotification({ userId: 'u' } as Notification);

  it('answers practice-only, which delivery records as a failed attempt', async () => {
    process.env[PUSH_PRACTICE_SETTING] = 'true';
    await expect(push()).resolves.toBe(PRACTICE_ONLY_NOT_SENT);
  });

  it('answers not configured without the setting', async () => {
    await expect(push()).resolves.toBe('PUSH_NOT_CONFIGURED');
  });
});
