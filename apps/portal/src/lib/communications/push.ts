/**
 * Push Notifications Service
 * 
 * Send push notifications via service worker
 */

import { prodConsole } from "@/lib/production-logger";

export interface PushNotificationPayload {
    title: string;
    body: string;
    icon?: string;
    badge?: string;
    tag?: string;
    url?: string;
    data?: Record<string, unknown>;
}

/**
 * Request push notification permission
 */
export async function requestNotificationPermission(): Promise<NotificationPermission> {
    if (!('Notification' in window)) {
        throw new Error('Push notifications not supported');
    }

    if (Notification.permission === 'granted') {
        return 'granted';
    }

    return await Notification.requestPermission();
}

/**
 * Subscribe to push notifications
 */
export async function subscribeToPushNotifications(): Promise<PushSubscription | null> {
    try {
        const permission = await requestNotificationPermission();

        if (permission !== 'granted') {
            // Notification permission denied by user
            return null;
        }

        const registration = await navigator.serviceWorker.ready;

        // Check if already subscribed
        let subscription = await registration.pushManager.getSubscription();

        if (!subscription) {
            // Subscribe to push
            subscription = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(
                    import.meta.env.VITE_VAPID_PUBLIC_KEY || ''
                ),
            });

            // Push subscription created successfully
        }

        return subscription;
    } catch (error) {
        prodConsole.error('[Push] Failed to subscribe to push notifications:', error);
        return null;
    }
}

/**
 * Unsubscribe from push notifications
 */
export async function unsubscribeFromPushNotifications(): Promise<boolean> {
    try {
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();

        if (subscription) {
            await subscription.unsubscribe();
            // Successfully unsubscribed from push notifications
            return true;
        }

        return false;
    } catch (error) {
        prodConsole.error('[Push] Failed to unsubscribe from push notifications:', error);
        return false;
    }
}

/**
 * Show local notification (doesn't require server)
 */
export async function showLocalNotification(payload: PushNotificationPayload): Promise<void> {
    const permission = await requestNotificationPermission();

    if (permission !== 'granted') {
        // Cannot show notification - permission denied
        return;
    }

    const registration = await navigator.serviceWorker.ready;

    // `vibrate` is honoured by service-worker notifications but absent from the DOM lib typings.
    const options: NotificationOptions & { vibrate?: number[] } = {
        body: payload.body,
        icon: payload.icon || '/icon-192.png',
        badge: payload.badge || '/badge-72.png',
        tag: payload.tag,
        data: payload.url || payload.data,
        vibrate: [200, 100, 200],
    };
    await registration.showNotification(payload.title, options);
}

/**
 * Convert VAPID key
 */
function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');

    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);

    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}

/**
 * Check if push notifications are supported
 */
export function arePushNotificationsSupported(): boolean {
    return (
        'serviceWorker' in navigator &&
        'PushManager' in window &&
        'Notification' in window
    );
}

/**
 * Get current push subscription
 */
export async function getCurrentPushSubscription(): Promise<PushSubscription | null> {
    try {
        const registration = await navigator.serviceWorker.ready;
        return await registration.pushManager.getSubscription();
    } catch (error) {
        prodConsole.error('[Push] Failed to get subscription:', error);
        return null;
    }
}
