/**
 * Billing Notification Channel Preferences API
 *
 * Channel-level billing notification toggles backed by the self-service
 * notification_preferences row (GET/PATCH /notifications/preferences). The
 * backend persists coarse per-CHANNEL flags (email/sms/push) plus a fee
 * category flag — it does NOT model a per-event x per-channel matrix, so the
 * owner billing card exposes the channels the backend can actually round-trip.
 * The caller is always resolved from the JWT (no client-supplied userId).
 */

import { backendApi } from './backendApi';

export interface BillingNotificationPreferences {
  email: boolean;
  sms: boolean;
  inApp: boolean;
  feeNotifications: boolean;
}

const DEFAULT_BILLING_PREFERENCES: BillingNotificationPreferences = {
  email: true,
  sms: false,
  inApp: true,
  feeNotifications: true,
};

/** Raw snake_case row returned by GET /notifications/preferences. */
interface NotificationPreferencesRow {
  email_enabled?: boolean;
  sms_enabled?: boolean;
  push_enabled?: boolean;
  fee_notifications?: boolean;
}

export async function fetchBillingNotificationPreferences(): Promise<BillingNotificationPreferences> {
  const { data } = await backendApi.get<NotificationPreferencesRow>(
    '/notifications/preferences'
  );
  return {
    email: data?.email_enabled ?? DEFAULT_BILLING_PREFERENCES.email,
    sms: data?.sms_enabled ?? DEFAULT_BILLING_PREFERENCES.sms,
    inApp: data?.push_enabled ?? DEFAULT_BILLING_PREFERENCES.inApp,
    feeNotifications:
      data?.fee_notifications ?? DEFAULT_BILLING_PREFERENCES.feeNotifications,
  };
}

export async function saveBillingNotificationPreferences(
  prefs: BillingNotificationPreferences
): Promise<void> {
  // Map the card's channel toggles onto the backend's snake_case channel +
  // category columns. The route derives the user from the JWT.
  await backendApi.patch('/notifications/preferences', {
    email_enabled: prefs.email,
    sms_enabled: prefs.sms,
    push_enabled: prefs.inApp,
    fee_notifications: prefs.feeNotifications,
  });
}
