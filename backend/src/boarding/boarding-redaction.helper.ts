import { scrubLogText } from '../common/log-redaction.util';

/**
 * FR-013 (INV-SEC-005, INV-TRUTH-015): boarding error bodies and log-like text
 * must never carry welfare, health, conduct or recipient contact content.
 * Keys naming such data are dropped outright (not masked), and every remaining
 * string is scrubbed for phone numbers, e-mail addresses and credentials.
 */
const PROTECTED_KEY_PATTERN =
  /welfare|health|medical|clinical|sick|conduct|counsel|diagnos|incident|phone|contact|msisdn|mobile|e_?mail|guardian|recipient|nok|next_of_kin/i;

export function isBoardingProtectedKey(key: string): boolean {
  return PROTECTED_KEY_PATTERN.test(key);
}

/** Returns a copy of a JSON-like value that is safe to return or persist. */
export function redactBoardingValue(value: unknown): unknown {
  if (typeof value === 'string') return scrubLogText(value);
  if (Array.isArray(value))
    return value.map((item) => redactBoardingValue(item));
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (isBoardingProtectedKey(key)) continue;
      out[scrubLogText(key)] = redactBoardingValue(item);
    }
    return out;
  }
  return value;
}
