/**
 * BPB-RESEARCH-SUPERVISION FR-019 / US-77.11 - reminders without manufactured noncompliance.
 *
 * Pure verdicts. A reminder for policy-defined due work is dispatched only when:
 * the exact approved due-work rule is configured (no default), the recipient's
 * consent is still active, and the consent's purpose is "reminder". A changed
 * consent or a wrong purpose denies dispatch before any effect.
 *
 * A delivery outcome is a delivery state only. It never produces an academic
 * noncompliance or missed-milestone finding: `academicFindingFor` returns null for
 * every delivery outcome, and milestone findings come from the due-work rule and
 * recorded work alone, not from whether a reminder arrived.
 *
 * Spec: features/feature-77-research-supervision.md FR-019, US-77.11, SC-005,
 * Failure Modes (reminder provider outage: delivery failed notice to staff).
 */

export const DUE_WORK_KINDS = [
  'progress_report',
  'thesis_draft',
  'thesis_submission',
  'examiner_review',
] as const;
export type DueWorkKind = (typeof DUE_WORK_KINDS)[number];

export interface ReminderRule {
  readonly ruleId: string;
  readonly version: string;
  readonly dueWork: DueWorkKind;
  /** Null means the programme has not decided the reminder cadence. */
  readonly leadDays: number | null;
}

export interface ReminderRecipient {
  readonly recipientId: string;
  readonly consentActive: boolean;
  readonly consentPurpose: 'reminder' | 'other';
}

export type ReminderDispatchVerdict =
  | { readonly dispatch: true; readonly ruleVersion: string }
  | {
      readonly dispatch: false;
      readonly code:
        'RULE_NOT_CONFIGURED' | 'CONSENT_REQUIRED' | 'PURPOSE_MISMATCH';
    };

/** Decides dispatch before any provider call. */
export function evaluateReminderDispatch(
  rule: ReminderRule | null,
  recipient: ReminderRecipient,
): ReminderDispatchVerdict {
  if (rule === null || rule.leadDays === null || rule.leadDays < 0) {
    return { dispatch: false, code: 'RULE_NOT_CONFIGURED' };
  }
  if (recipient.consentPurpose !== 'reminder')
    return { dispatch: false, code: 'PURPOSE_MISMATCH' };
  if (!recipient.consentActive)
    return { dispatch: false, code: 'CONSENT_REQUIRED' };
  return { dispatch: true, ruleVersion: rule.version };
}

export type ReminderDeliveryState = 'queued' | 'delivered' | 'delivery_failed';

/** A delivery outcome changes only the delivery state. */
export function recordReminderDelivery(
  outcome: 'delivered' | 'failed',
): ReminderDeliveryState {
  return outcome === 'delivered' ? 'delivered' : 'delivery_failed';
}

/** A delivery failure, or any delivery outcome, never creates an academic finding. */
export function academicFindingFor(
  _deliveryState: ReminderDeliveryState,
): null {
  return null;
}

/** Metric name for delivery failures, kept separate from any academic metric (Observability). */
export const REMINDER_DELIVERY_FAILED_METRIC = 'reminder_delivery_failed_total';
