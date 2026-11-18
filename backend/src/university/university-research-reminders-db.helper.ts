import { createHash } from 'node:crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type {
  ReminderDispatchVerdict,
  ReminderRule,
} from './research-reminders.helper';
import type {
  ReminderDeliveryOutcome,
  ResearchReminderProvider,
} from './research-reminder-provider';

/** A provider exception is a delivery failure, never a request failure. */
export async function attemptDelivery(
  provider: ResearchReminderProvider,
  input: Parameters<ResearchReminderProvider['send']>[0],
): Promise<ReminderDeliveryOutcome> {
  try {
    return await provider.send(input);
  } catch {
    return 'failed';
  }
}

/**
 * Digest of an effectful write as its intent first carried it. A replay with the
 * same intent_id must present the same digest, or it is an intent conflict.
 */
export function intentDigest(parts: readonly unknown[]): string {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}

/** Projects a stored rule onto the pure evaluator's shape. */
export function toReminderRule(rule: {
  id: string;
  version: number;
  due_work: string;
  lead_days: number;
}): ReminderRule {
  return {
    ruleId: rule.id,
    version: String(rule.version),
    dueWork: rule.due_work as ReminderRule['dueWork'],
    leadDays: rule.lead_days,
  };
}

/** Maps a denied verdict onto its stable domain code. Nothing is written first. */
export function reminderDenied(
  verdict: Extract<ReminderDispatchVerdict, { dispatch: false }>,
): DomainException {
  if (verdict.code === 'RULE_NOT_CONFIGURED')
    return new DomainException(
      ErrorCode.RESEARCH_RULE_NOT_CONFIGURED,
      'No reminder rule is approved for this due work',
      { pendingDecision: 'programme due-work reminder rule' },
    );
  if (verdict.code === 'PURPOSE_MISMATCH')
    return new DomainException(
      ErrorCode.RESEARCH_PURPOSE_MISMATCH,
      'The recipient consent is not for reminders',
      { pendingDecision: 'reminder purpose consent' },
    );
  return new DomainException(
    ErrorCode.RESEARCH_CONSENT_REQUIRED,
    'The recipient has not consented to reminders',
    { pendingDecision: 'recipient reminder consent' },
  );
}
