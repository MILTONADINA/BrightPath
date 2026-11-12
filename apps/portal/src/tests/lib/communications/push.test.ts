import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Mock } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

import {
  arePushNotificationsSupported,
  requestNotificationPermission,
  subscribeToPushNotifications,
  unsubscribeFromPushNotifications,
  showLocalNotification,
  getCurrentPushSubscription,
} from '@/lib/communications/push';

// ------------------------------------------------------------------ helpers
function setupNotificationApi(permission: NotificationPermission = 'granted') {
  Object.defineProperty(global, 'Notification', {
    value: {
      permission,
      requestPermission: vi.fn().mockResolvedValue(permission),
    },
    configurable: true,
    writable: true,
  });
}

function setupServiceWorker(
  subscription: PushSubscription | null = null,
  overrides: Partial<{
    getSubscription: Mock<() => Promise<PushSubscription | null>>;
    subscribe: Mock<() => Promise<PushSubscription>>;
    showNotification: Mock<() => Promise<void>>;
  }> = {}
) {
  const pushManager = {
    getSubscription: vi.fn().mockResolvedValue(subscription),
    subscribe: vi.fn().mockResolvedValue({ endpoint: 'https://push.example.com' } as unknown as PushSubscription),
    ...overrides,
  };

  const registration = {
    pushManager,
    showNotification: vi.fn().mockResolvedValue(undefined),
  };

  Object.defineProperty(global.navigator, 'serviceWorker', {
    value: { ready: Promise.resolve(registration) },
    configurable: true,
    writable: true,
  });

  return { registration, pushManager };
}

// ------------------------------------------------------------------ tests

describe('arePushNotificationsSupported', () => {
  beforeEach(() => {
    // Ensure all required globals exist
    Object.defineProperty(global, 'PushManager', { value: {}, configurable: true });
    setupNotificationApi();
    setupServiceWorker();
  });

  it('returns true when serviceWorker, PushManager, and Notification are all present', () => {
    expect(arePushNotificationsSupported()).toBe(true);
  });

  it('returns false when serviceWorker is absent', () => {
    const original = global.navigator.serviceWorker;
    // @ts-expect-error intentional
    delete global.navigator.serviceWorker;
    expect(arePushNotificationsSupported()).toBe(false);
    Object.defineProperty(global.navigator, 'serviceWorker', { value: original, configurable: true });
  });
});

describe('requestNotificationPermission', () => {
  it('returns "granted" immediately when already granted', async () => {
    setupNotificationApi('granted');
    const result = await requestNotificationPermission();
    expect(result).toBe('granted');
    // requestPermission should NOT have been called again
    expect(global.Notification.requestPermission).not.toHaveBeenCalled();
  });

  it('calls requestPermission when status is "default"', async () => {
    setupNotificationApi('default');
    global.Notification.requestPermission = vi.fn().mockResolvedValue('granted');
    const result = await requestNotificationPermission();
    expect(global.Notification.requestPermission).toHaveBeenCalled();
    expect(result).toBe('granted');
  });

  it('throws when Notification API is absent', async () => {
    const backup = global.Notification;
    // @ts-expect-error intentional
    delete global.Notification;
    await expect(requestNotificationPermission()).rejects.toThrow('Push notifications not supported');
    global.Notification = backup;
  });
});

describe('subscribeToPushNotifications', () => {
  beforeEach(() => {
    setupNotificationApi('granted');
  });

  it('returns existing subscription if already subscribed', async () => {
    const existingSub = { endpoint: 'https://push.example.com/existing' } as unknown as PushSubscription;
    setupServiceWorker(existingSub);

    const result = await subscribeToPushNotifications();
    expect(result).toBe(existingSub);
  });

  it('creates a new subscription when none exists', async () => {
    const { pushManager } = setupServiceWorker(null);
    const newSub = { endpoint: 'https://push.example.com/new' } as unknown as PushSubscription;
    pushManager.subscribe.mockResolvedValueOnce(newSub);

    const result = await subscribeToPushNotifications();
    expect(result).toBe(newSub);
    expect(pushManager.subscribe).toHaveBeenCalledWith(
      expect.objectContaining({ userVisibleOnly: true })
    );
  });

  it('returns null when permission is denied', async () => {
    setupNotificationApi('denied');
    global.Notification.requestPermission = vi.fn().mockResolvedValue('denied');
    const result = await subscribeToPushNotifications();
    expect(result).toBeNull();
  });

  it('returns null and logs on serviceWorker error', async () => {
    Object.defineProperty(global.navigator, 'serviceWorker', {
      value: { ready: Promise.reject(new Error('SW error')) },
      configurable: true,
      writable: true,
    });

    const result = await subscribeToPushNotifications();
    expect(result).toBeNull();
  });
});

describe('unsubscribeFromPushNotifications', () => {
  it('calls unsubscribe and returns true when subscription exists', async () => {
    const mockUnsubscribe = vi.fn().mockResolvedValue(true);
    const sub = { unsubscribe: mockUnsubscribe } as unknown as PushSubscription;
    setupServiceWorker(sub);

    const result = await unsubscribeFromPushNotifications();
    expect(mockUnsubscribe).toHaveBeenCalled();
    expect(result).toBe(true);
  });

  it('returns false when no subscription exists', async () => {
    setupServiceWorker(null);
    const result = await unsubscribeFromPushNotifications();
    expect(result).toBe(false);
  });

  it('returns false and logs on error', async () => {
    Object.defineProperty(global.navigator, 'serviceWorker', {
      value: { ready: Promise.reject(new Error('SW unavailable')) },
      configurable: true,
      writable: true,
    });

    const result = await unsubscribeFromPushNotifications();
    expect(result).toBe(false);
  });
});

describe('showLocalNotification', () => {
  it('calls registration.showNotification with correct options', async () => {
    setupNotificationApi('granted');
    const { registration } = setupServiceWorker();

    await showLocalNotification({
      title: 'Test Title',
      body: 'Test Body',
      tag: 'test-tag',
    });

    expect(registration.showNotification).toHaveBeenCalledWith(
      'Test Title',
      expect.objectContaining({
        body: 'Test Body',
        tag: 'test-tag',
      })
    );
  });

  it('does nothing when permission is denied', async () => {
    setupNotificationApi('denied');
    global.Notification.requestPermission = vi.fn().mockResolvedValue('denied');
    const { registration } = setupServiceWorker();

    await showLocalNotification({ title: 'No-op', body: 'Denied' });

    expect(registration.showNotification).not.toHaveBeenCalled();
  });

  it('uses default icon when none provided', async () => {
    setupNotificationApi('granted');
    const { registration } = setupServiceWorker();

    await showLocalNotification({ title: 'Icon test', body: 'body' });

    expect(registration.showNotification).toHaveBeenCalledWith(
      'Icon test',
      expect.objectContaining({ icon: '/icon-192.png' })
    );
  });
});

describe('getCurrentPushSubscription', () => {
  it('returns the active push subscription', async () => {
    const sub = { endpoint: 'https://push.example.com' } as unknown as PushSubscription;
    setupServiceWorker(sub);

    const result = await getCurrentPushSubscription();
    expect(result).toBe(sub);
  });

  it('returns null when no subscription is active', async () => {
    setupServiceWorker(null);
    const result = await getCurrentPushSubscription();
    expect(result).toBeNull();
  });

  it('returns null and logs on error', async () => {
    Object.defineProperty(global.navigator, 'serviceWorker', {
      value: { ready: Promise.reject(new Error('SW gone')) },
      configurable: true,
      writable: true,
    });

    const result = await getCurrentPushSubscription();
    expect(result).toBeNull();
  });
});
