/**
 * Preview minimisation for outbound communication (BP-COMMS-EMAIL-DISCLOSURE-001,
 * BP-COMMS-SMS-DISCLOSURE-001; features/feature-09 FR-002 and FR-017).
 *
 * A preview surface (an SMS body on a lock screen, an email subject and its
 * leading text in a forwarded message) must not carry sensitive school detail,
 * even when the sender supplied it. Detection is deliberately conservative and
 * English-only: it is a refusal gate, not a translation or classifier, and the
 * matched text is never returned so the refusal cannot echo the detail back.
 */
import { replaceTagsLinear } from '../common/linear-tag-strip.helper';

export const SENSITIVE_PREVIEW_CATEGORIES = [
  'debt',
  'absence',
  'health',
  'conduct',
  'credential',
] as const;

export type SensitivePreviewCategory =
  (typeof SENSITIVE_PREVIEW_CATEGORIES)[number];

const SENSITIVE_PATTERNS: Record<SensitivePreviewCategory, RegExp> = {
  debt: /\b(debt|arrears|owing|(fees?|balance|payments?|invoices?) (are |is )?(overdue|due|unpaid|outstanding)|overdue (fees?|balance|payments?)|outstanding (fees?|balance|payments?|invoices?)|unpaid (fees?|invoices?)|fee balance|school fees? (due|balance))\b/i,
  absence:
    /\b(absen(t|ce|ces)|truan(t|cy)|sick leave|missed (school|class|lessons?)|late arrivals?)\b/i,
  health:
    /\b(health|medical|medication|diagnos[ie]s?|diagnosed|illness|allerg(y|ies|ic)|injur(y|ies|ed)|disabilit(y|ies)|hospital|asthma|epilep\w*|diabet\w*|pregnan\w*)\b/i,
  conduct:
    /\b(misconduct|disciplin(e|ary)|suspen(ded|sion)|detention|behaviou?r (incident|report|concerns?)|expelled|expulsion|bullying|incident report)\b/i,
  credential:
    /\b(password|passcode|pin code|one[- ]time (code|password)|verification code|otp|api[- ]?key|secret key|access token)\b/i,
};

/** Categories of sensitive detail present in `text`. Never returns the matched text. */
export function findSensitivePreviewCategories(
  text: string,
): SensitivePreviewCategory[] {
  return SENSITIVE_PREVIEW_CATEGORIES.filter((category) =>
    SENSITIVE_PATTERNS[category].test(text),
  );
}

/** Email preview = subject plus the leading characters of the plain-text body. */
export const EMAIL_PREVIEW_CHARS = 200;

export function emailPreviewText(input: {
  subject: string;
  textContent?: string;
  htmlContent: string;
}): string {
  const body = input.textContent ?? replaceTagsLinear(input.htmlContent, ' ');
  return `${input.subject}\n${body.slice(0, EMAIL_PREVIEW_CHARS)}`;
}

export const EMAIL_PREVIEW_SENSITIVE_DETAIL = 'EMAIL_PREVIEW_SENSITIVE_DETAIL';
export const SMS_PREVIEW_SENSITIVE_DETAIL = 'SMS_PREVIEW_SENSITIVE_DETAIL';
