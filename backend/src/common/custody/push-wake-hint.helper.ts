/**
 * Feature 26 FR-027 / FR-028 (BP-PUSH-WAKE-001).
 *
 * A native push is a wake hint only: it carries no title, body, learner or
 * message content and no tenant identifier, and it is sent only for an event
 * class the active profile enables. O-26-2 (decided): no event class is
 * enabled by default, so an empty enablement set sends nothing.
 */

export const WAKE_HINT_KIND = 'wake' as const;

/** Closed set of wake event classes (working labels; LB-09 assigns ids). */
export const WAKE_EVENT_CLASSES = [
  'attendance',
  'grade',
  'fee',
  'announcement',
  'message',
] as const;
export type WakeEventClass = (typeof WAKE_EVENT_CLASSES)[number];

/** Keys a wake-hint data payload may carry; anything else is content. */
// Key names match what apps/flutter/lib/core/notifications/notification_router.dart
// already reads (`category`), so routing to the catch-up screen keeps working.
export const WAKE_HINT_ALLOWED_KEYS = Object.freeze([
  'kind',
  'category',
  'notificationId',
]);

export interface WakeHintPayload {
  kind: typeof WAKE_HINT_KIND;
  /** The wake event class. */
  category: WakeEventClass;
  /** Opaque id so the device can de-duplicate wakes; carries no content. */
  notificationId: string;
}

export interface DeviceBinding {
  principalId: string;
  tenantId: string;
  environment: string;
  /** Provider feedback marked the token invalid, or the principal logged out. */
  unbound: boolean;
}

export interface WakeTarget {
  principalId: string;
  tenantId: string;
  environment: string;
}

export function isWakeEventClass(value: unknown): value is WakeEventClass {
  return (
    typeof value === 'string' &&
    (WAKE_EVENT_CLASSES as readonly string[]).includes(value)
  );
}

/**
 * Build the minimum-content payload, or null when the class is not enabled.
 */
export function buildWakeHint(
  eventClass: string | undefined,
  hintId: string,
  enabledClasses: ReadonlySet<WakeEventClass>,
): WakeHintPayload | null {
  if (!isWakeEventClass(eventClass) || !enabledClasses.has(eventClass)) {
    return null;
  }
  return { kind: WAKE_HINT_KIND, category: eventClass, notificationId: hintId };
}

/** True when a data map contains only wake-hint keys (no content). */
export function isMinimumContent(data: Record<string, unknown>): boolean {
  return Object.keys(data).every((k) => WAKE_HINT_ALLOWED_KEYS.includes(k));
}

/**
 * FR-028: a binding receives a wake only for the exact principal, tenant and
 * environment it was registered under, and never after unbinding.
 */
export function bindingMayWake(
  binding: DeviceBinding,
  target: WakeTarget,
): boolean {
  return (
    !binding.unbound &&
    binding.principalId === target.principalId &&
    binding.tenantId === target.tenantId &&
    binding.environment === target.environment
  );
}

/**
 * Minimum-content data map for a wake that is not class-gated (used by the
 * current push channel until a profile declares its enabled classes): only
 * the kind, the class label when it is a known class, and the opaque id.
 */
export function minimumWakeData(
  eventClass: string | undefined,
  hintId: string,
): Record<string, string> {
  return {
    kind: WAKE_HINT_KIND,
    category: isWakeEventClass(eventClass) ? eventClass : '',
    notificationId: hintId,
  };
}
