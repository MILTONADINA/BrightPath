/**
 * FR-021 / FR-025: plain-language text for why a recognition was withheld. An unknown
 * reason is still shown as withheld (deny by default), never as published.
 */
export const WITHHELD_REASON_TEXT: Record<string, string> = {
  no_approved_award: 'No approved award decision (pending, withdrawn or none recorded)',
  consent_not_granted: 'Learner consent to disclose is not granted (completion never implies consent)',
  disclosure_not_authorized: 'The issuer disclosure policy does not authorize this field',
  policy_not_configured: 'No issuer disclosure policy is configured',
};

export function withheldReasonText(reason: string | null | undefined): string {
  if (!reason) return 'Withheld: no reason was returned, so nothing is published';
  return WITHHELD_REASON_TEXT[reason] ?? `Withheld (${reason})`;
}
