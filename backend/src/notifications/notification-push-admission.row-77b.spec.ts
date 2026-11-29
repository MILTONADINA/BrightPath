import { ConfigService } from '@nestjs/config';
import * as admin from 'firebase-admin';
import type { NotificationDeviceTokensService } from './notification-device-tokens.service';
import { NotificationPushService } from './notification-push.service';

// Feature 26 FR-027 / feature 55 FR-001 (triage row 77 part b): a push is
// initiated only when the channel is configured; otherwise it rejects before
// any device-token read or FCM call.
describe('push initiation admission before effect (row 77b)', () => {
  it('rejects with no token read and no FCM call while the channel is unconfigured', async () => {
    const getDeviceTokens = jest.fn();
    const tokens = {
      getDeviceTokens,
    } as unknown as NotificationDeviceTokensService;
    const push = new NotificationPushService(new ConfigService({}), tokens);
    push.onModuleInit();
    expect(push.fcmEnabled).toBe(false);
    const messaging = jest.spyOn(admin, 'messaging');
    await expect(
      push.sendPushNotification({ id: 'n1', userId: 'u1' } as never),
    ).rejects.toThrow('Push channel unavailable');
    expect(getDeviceTokens).not.toHaveBeenCalled();
    expect(messaging).not.toHaveBeenCalled();
    messaging.mockRestore();
  });
});
