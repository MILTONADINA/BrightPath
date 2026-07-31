export interface FeeReminderRunSummary {
  selectedRules: number;
  processedRules: number;
  remindersSent: number;
  remindersFailed: number;
  errors: number;
}

/**
 * A fully failed run must give the scheduler a retry/alert signal. Empty runs
 * are valid, and partially delivered runs stay 200 because retrying the whole
 * invocation could duplicate provider side effects that already succeeded.
 */
export function feeReminderRunOutcome(
  summary: FeeReminderRunSummary,
): { success: boolean; status: 200 | 503 } {
  const everyRuleFailedBeforeCompletion = summary.selectedRules > 0 &&
    summary.processedRules === 0 && summary.errors > 0;
  const everyAttemptedDeliveryFailed = summary.remindersSent === 0 &&
    summary.remindersFailed > 0;

  if (everyRuleFailedBeforeCompletion || everyAttemptedDeliveryFailed) {
    return { success: false, status: 503 };
  }
  return { success: true, status: 200 };
}
