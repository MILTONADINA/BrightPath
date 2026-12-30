/**
 * features/feature-09 US-09.5 (BP-COMMS-EMAIL/SMS-DISCLOSURE-001 family) and
 * BLUEPRINT.md 10.4: "Push contains only a generic opaque wake hint."
 *
 * Today backend/src/notifications/notification-push.service.ts copies the
 * notification title, message and data map into the provider payload, so a
 * lock-screen preview can show a debt, absence reason or health detail the
 * sender wrote. This helper builds the only payload a push may carry: a fixed,
 * content-free title/body and the opaque notification id the authenticated app
 * uses to fetch the real content from NestJS. It never reads the title, message,
 * category or data, so nothing the sender supplied can reach the preview.
 *
 * It lives under communication/voice/ only because of this round's file
 * ownership; the integrator may move it next to the push service (wiring.md).
 */

/**
 * The fixed wake text. English only: no reviewed translation exists, and the
 * text names no learner, school, category or amount.
 */
export const PUSH_WAKE_HINT_TITLE = 'BrightPath';
export const PUSH_WAKE_HINT_BODY =
  'You have a new update. Open the app to view it.';

export interface PushWakeHintSource {
  /** Opaque record id; the only field taken from the notification. */
  id: string;
}

export interface PushWakeHint {
  notification: { title: string; body: string };
  data: { notificationId: string };
}

export function pushWakeHint(source: PushWakeHintSource): PushWakeHint {
  return {
    notification: { title: PUSH_WAKE_HINT_TITLE, body: PUSH_WAKE_HINT_BODY },
    data: { notificationId: String(source.id) },
  };
}

/** Text a lock screen could show for this hint (title plus body). */
export function pushWakeHintPreviewText(hint: PushWakeHint): string {
  return `${hint.notification.title}\n${hint.notification.body}`;
}
