import { Notification } from './notification-push.service';

// A loaded preferences row (or null when the user has none). Fan-out callers
// batch-load these once and pass them into sendNotification so per-recipient
// delivery skips its own findUnique. `UNSET` distinguishes "no arg → query
// myself" from "arg is null → user genuinely has no prefs row, apply defaults".
export type PrefsRow = Record<string, unknown> | null;
export const PREFS_UNSET = Symbol('prefs-unset');

// Maps a notification CATEGORY to the boolean preference column that suppresses
// it. Keyed on category (content), NOT type (severity: info/warning/…) — the old
// map keyed on type, so 'grade'/'fee'/… never matched and the category toggles
// had no delivery effect (and a 'warning'-severity notice was wrongly gated by
// the attendance toggle).
const TYPE_PREF_FIELD: Record<string, string> = {
  attendance: 'attendance_notifications',
  grade: 'grade_notifications',
  fee: 'fee_notifications',
  announcement: 'announcement_notifications',
};

type DeliverableNotification = Omit<Notification, 'id' | 'createdAt' | 'read'>;

// Applies the recipient's preferences in place (mutating notification.channels)
// and returns whether to proceed. `send: false` means the notification is fully
// suppressed; `skip` carries a debug-log reason. A null prefs row means "no
// preferences" → send as-is (unchanged default behaviour). Same channel
// decisions as the inline path it replaced — extracted so a batched fan-out can
// supply the row instead of issuing a per-recipient query.
export function applyPreferences(
  notification: DeliverableNotification,
  p: PrefsRow,
): { send: boolean; skip?: string } {
  if (!p) return { send: true };
  const prefField = TYPE_PREF_FIELD[notification.category ?? ''];
  if (prefField && p[prefField] === false) {
    return {
      send: false,
      skip: `Notification skipped: ${prefField} disabled for user ${notification.userId}`,
    };
  }
  notification.channels = notification.channels.filter((ch) => {
    if (ch === 'push' && !p.push_enabled) return false;
    if (ch === 'email' && !p.email_enabled) return false;
    if (ch === 'sms' && !p.sms_enabled) return false;
    return true;
  });
  // Quiet-hours suppression intentionally NOT applied: the table has no
  // quiet_hours_*/timezone columns (isInQuietHours retained for a future
  // owner-gated migration that adds the columns + DTO fields).
  if (notification.channels.length === 0) {
    return {
      send: false,
      skip: `All channels disabled for user ${notification.userId}`,
    };
  }
  return { send: true };
}
