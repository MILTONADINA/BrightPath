/**
 * Notification-preferences types + casing bridge.
 *
 * The backend stores/validates a FLAT snake_case shape: GET
 * /notifications/preferences returns it, and the PATCH/POST DTO
 * (`UpdateNotificationPreferencesDto`) whitelists exactly these keys under the
 * global `forbidNonWhitelisted` ValidationPipe. The portal models preferences
 * as a nested camelCase `NotificationPreferences`. backendApi performs no
 * casing transform, so callers must map explicitly — otherwise the nested
 * camelCase body is rejected with 400 (forbidNonWhitelisted).
 */

export interface NotificationPreferences {
  email: boolean;
  sms: boolean;
  whatsapp: boolean;
  push: boolean;
  categories: {
    grades: boolean;
    fees: boolean;
    attendance: boolean;
    announcements: boolean;
  };
}

export const DEFAULT_PREFERENCES: NotificationPreferences = {
  email: true,
  sms: false,
  whatsapp: false,
  push: true,
  categories: {
    grades: true,
    fees: true,
    attendance: true,
    announcements: true,
  },
};

export interface BackendNotificationPreferences {
  email_enabled?: boolean;
  sms_enabled?: boolean;
  whatsapp_enabled?: boolean;
  push_enabled?: boolean;
  grade_notifications?: boolean;
  fee_notifications?: boolean;
  attendance_notifications?: boolean;
  announcement_notifications?: boolean;
}

/** Map a flat backend preferences row into the nested portal shape. */
export function mapPreferences(
  data: BackendNotificationPreferences | null | undefined
): NotificationPreferences {
  const d = data ?? {};
  const def = DEFAULT_PREFERENCES;
  return {
    email: d.email_enabled ?? def.email,
    sms: d.sms_enabled ?? def.sms,
    whatsapp: d.whatsapp_enabled ?? def.whatsapp,
    push: d.push_enabled ?? def.push,
    categories: {
      grades: d.grade_notifications ?? def.categories.grades,
      fees: d.fee_notifications ?? def.categories.fees,
      attendance: d.attendance_notifications ?? def.categories.attendance,
      announcements:
        d.announcement_notifications ?? def.categories.announcements,
    },
  };
}

/** Map the nested portal shape into the flat snake_case DTO contract. */
export function toBackendPreferences(
  preferences: NotificationPreferences
): BackendNotificationPreferences {
  return {
    email_enabled: preferences.email,
    sms_enabled: preferences.sms,
    whatsapp_enabled: preferences.whatsapp,
    push_enabled: preferences.push,
    grade_notifications: preferences.categories.grades,
    attendance_notifications: preferences.categories.attendance,
    fee_notifications: preferences.categories.fees,
    announcement_notifications: preferences.categories.announcements,
  };
}
