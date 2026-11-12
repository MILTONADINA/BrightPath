/**
 * Feature 83 FR-008 / FR-017 (US-83.5 / US-83.10): the SMS provider path stops
 * a recipient at the dependent-processing boundary immediately before the
 * provider send. A stopped recipient is recorded as skipped with the closed
 * gate code; it never alters any other recipient's attempt or outcome, and no
 * message content is logged for it.
 */
import { DependentProcessingGate } from '../../privacy-rights/dependent-processing-gate.helper';
import type { SmsRecipient } from './sms-recipient-materialization.helper';
import type { SendSmsResult } from './sms-sender-types.helper';

/** null: proceed to the provider; otherwise the skipped result to record. */
export async function gateSmsRecipient(
  gate: DependentProcessingGate,
  tenantId: string | undefined,
  recipient: SmsRecipient,
): Promise<SendSmsResult | null> {
  const verdict = await gate.check({
    tenantId,
    channel: 'sms',
    // A recipient addressed only by phone carries no subject identity.
    subject: recipient.privacy ?? null,
  });
  if (verdict.run) return null;
  return { success: false, skipped: true, error: verdict.code };
}
