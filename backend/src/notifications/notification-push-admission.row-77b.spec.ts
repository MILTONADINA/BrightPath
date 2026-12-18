import { ConfigService } from '@nestjs/config';
import * as admin from 'firebase-admin';
import { NotificationPushService } from './notification-push.service';

// Feature 26 FR-027 / feature 55 FR-001 (triage row 77 part b): a push is
// initiated only when the channel is configured; otherwise it refuses before
// any device-token read or FCM call.
describe('push initiation admission before effect (row 77b)', () => {
  it('returns not configured with no token read and no FCM call while the channel is unconfigured', async () => {
    const getDeviceTokens = jest.fn();
    const tokens = {
      getDeviceTokens,
    };
    const push = new NotificationPushService(
      new ConfigService({}),
      tokens as never,
    );
    push.onModuleInit();
    expect(push.fcmEnabled).toBe(false);
    const messaging = jest.spyOn(admin, 'messaging');
    await expect(
      push.sendPushNotification({ id: 'n1', userId: 'u1' } as never),
    ).resolves.toBe('PUSH_NOT_CONFIGURED');
    expect(getDeviceTokens).not.toHaveBeenCalled();
    expect(messaging).not.toHaveBeenCalled();
    messaging.mockRestore();
  });
});
