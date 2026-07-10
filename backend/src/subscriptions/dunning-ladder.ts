/**
 * Pure dunning-ladder decision for the overdue-subscription cron. Extracted so
 * the escalation tiers (incl. the second reminder, which the config exposed but
 * the service never acted on) live in one testable place and keep the lifecycle
 * service under its line budget.
 *
 * `second_reminder` is a DISTINCT level from `reminder` — the notification
 * idempotency key derives from the level string, so reusing 'reminder' would
 * make a day-5 second reminder collide with the day-3 reminder and never send.
 */
export type DunningLevel = 'reminder' | 'second_reminder' | 'warning';

export interface DunningThresholds {
  firstReminderDays: number;
  secondReminderDays: number;
  finalNoticeDays: number;
  autoSuspendDays: number;
}

export type DunningStep =
  | { kind: 'suspend' }
  | { kind: 'notify'; level: DunningLevel; title: string; message: string }
  | null;

export function resolveDunningStep(
  daysPastDue: number,
  cfg: DunningThresholds,
): DunningStep {
  const overdue = `Your subscription payment is ${daysPastDue} days overdue.`;
  if (daysPastDue >= cfg.autoSuspendDays) return { kind: 'suspend' };
  if (daysPastDue >= cfg.finalNoticeDays)
    return {
      kind: 'notify',
      level: 'warning',
      title: 'Payment Overdue — Action Required',
      message: `${overdue} Please update your payment method to avoid service suspension.`,
    };
  if (daysPastDue >= cfg.secondReminderDays)
    return {
      kind: 'notify',
      level: 'second_reminder',
      title: 'Second Payment Reminder',
      message: `${overdue} This is a second reminder — please pay to avoid a final notice.`,
    };
  if (daysPastDue >= cfg.firstReminderDays)
    return {
      kind: 'notify',
      level: 'reminder',
      title: 'Payment Reminder',
      message: `${overdue} Please make a payment to keep your account active.`,
    };
  return null;
}
