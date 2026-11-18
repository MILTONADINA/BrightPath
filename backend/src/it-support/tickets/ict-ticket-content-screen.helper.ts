/**
 * FR-010 (BP-ICT-SUPPORT-TICKET-001): minimum-necessary ticket diagnostics.
 *
 * Pure functions, no I/O. Free text is screened BEFORE persistence, logging or
 * display: credentials, tokens, session handles, recovery links, private keys,
 * one-time codes and personal identifiers are replaced by a class marker. The
 * caller is told which classes were removed (never the removed value), so the
 * ticket is not rejected silently (edge case "looks like a password").
 *
 * Because redaction happens before the write, a retry cannot store the
 * original (Failure Modes, "Ticket text contains a secret").
 */
import { scrubPhoneNumbers } from '../../common/pii-mask.util';
import {
  RunAnchoredPattern,
  charClass,
} from '../../common/run-anchored-pattern.helper';

export type IctRedactionClass =
  | 'private_key'
  | 'jwt'
  | 'bearer_token'
  | 'provider_api_key'
  | 'recovery_link'
  | 'url_secret_param'
  | 'session_handle'
  | 'password'
  | 'credential_assignment'
  | 'one_time_code'
  | 'email_address'
  | 'phone_number'
  | 'identity_number';

interface Rule {
  readonly cls: IctRedactionClass;
  readonly pattern: RegExp;
  /** Keep the capture group 1 prefix (e.g. "password: ") before the marker. */
  readonly keepPrefix?: boolean;
}

const marker = (cls: IctRedactionClass) => `[redacted:${cls}]`;

/**
 * Order matters: broad structural secrets first (key blocks, JWTs, links),
 * then labelled assignments, then personal identifiers.
 */
const RULES: readonly Rule[] = [
  {
    cls: 'private_key',
    pattern:
      /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g,
  },
  {
    cls: 'jwt',
    pattern: /\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]+/g,
  },
  {
    cls: 'bearer_token',
    pattern: /\b(?:Bearer|Basic|Token)\s+[A-Za-z0-9._~+/=-]{8,}/gi,
  },
  {
    cls: 'provider_api_key',
    pattern:
      /\b(?:sk|pk|rk)_(?:live|test)_[A-Za-z0-9]{8,}|\bsk-[A-Za-z0-9_-]{16,}|\bAKIA[0-9A-Z]{16}\b|\bgh[pousr]_[A-Za-z0-9]{20,}|\bxox[abposr]-[A-Za-z0-9-]{10,}|\bAIza[0-9A-Za-z_-]{30,}|\bsbp_[A-Za-z0-9]{20,}/g,
  },
  {
    cls: 'recovery_link',
    pattern:
      /\bhttps?:\/\/[^\s"'<>]*(?:reset|recover|recovery|magic[-_]?link|verify|confirm|invite|otp|token|type=recovery)[^\s"'<>]*/gi,
  },
  {
    cls: 'url_secret_param',
    pattern:
      /([?&#;](?:access_token|refresh_token|id_token|code_verifier|client_secret|api_key|apikey|token|code|otp|key|secret|signature|sig|password)=)[^&#\s"'<>]+/gi,
    keepPrefix: true,
  },
  {
    cls: 'session_handle',
    pattern:
      /\b((?:session(?:[_ -]?(?:id|token|handle|cookie))?|sid|cookie|sb-[a-z0-9-]*-auth-token|set-cookie)\s*[:=]\s*)(?!\[redacted)[^\s,;]{6,}/gi,
    keepPrefix: true,
  },
  {
    cls: 'password',
    pattern:
      /\b((?:password|passwd|pwd|passcode|pass\s*word|pin(?:\s*code)?)\s*(?:is|=|:)\s*)(?!\[redacted)[^\s,;]{3,}/gi,
    keepPrefix: true,
  },
  {
    cls: 'credential_assignment',
    pattern:
      /\b((?:api[_ -]?key|secret(?:[_ -]?key)?|client[_ -]?secret|access[_ -]?key|private[_ -]?key|auth[_ -]?token|access[_ -]?token|refresh[_ -]?token|token)\s*(?:is|=|:)\s*)(?!\[redacted)[^\s,;]{6,}/gi,
    keepPrefix: true,
  },
  {
    cls: 'one_time_code',
    pattern:
      /\b((?:otp|one[- ]time (?:code|password)|verification code|security code|2fa code|mfa code|auth code)\s*(?:is|=|:)?\s*)\d{4,10}\b/gi,
    keepPrefix: true,
  },
  {
    cls: 'email_address',
    // Linear-time replace; a plain global pattern is quadratic on a long
    // letter run with no `@` (SEC-F18 sibling, CWE-1333).
    pattern: new RunAnchoredPattern(
      /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
      charClass(/[A-Za-z0-9._%+-]/),
    ),
  },
  /** Long digit runs (national id, passport, account numbers); phones below. */
  { cls: 'identity_number', pattern: /\b[A-Z]{0,3}\d{9,}\b/g },
];

export interface IctScreenResult {
  readonly text: string | null;
  readonly removed: readonly IctRedactionClass[];
}

/** Screen one free-text value. `null`/`undefined` pass through as `null`. */
export function screenIctTicketText(
  value: string | null | undefined,
): IctScreenResult {
  if (value === null || value === undefined) return { text: null, removed: [] };
  const removed = new Set<IctRedactionClass>();
  let text = value;
  for (const rule of RULES) {
    rule.pattern.lastIndex = 0;
    text = text.replace(rule.pattern, (_match: string, prefix?: unknown) => {
      removed.add(rule.cls);
      const keep = rule.keepPrefix && typeof prefix === 'string' ? prefix : '';
      return `${keep}${marker(rule.cls)}`;
    });
  }
  const phoneScrubbed = scrubPhoneNumbers(text);
  if (phoneScrubbed !== text) removed.add('phone_number');
  return { text: phoneScrubbed, removed: [...removed].sort() };
}

/** Screen several fields; returns the union of removed classes. */
export function screenIctTicketFields<K extends string>(
  fields: Record<K, string | null | undefined>,
): { values: Record<K, string | null>; removed: readonly IctRedactionClass[] } {
  const values = {} as Record<K, string | null>;
  const removed = new Set<IctRedactionClass>();
  for (const key of Object.keys(fields) as K[]) {
    const result = screenIctTicketText(fields[key]);
    values[key] = result.text;
    result.removed.forEach((cls) => removed.add(cls));
  }
  return { values, removed: [...removed].sort() };
}

/** True when the text still matches any rule (nightly re-scan, SC-005). */
export function ictTextStillMatches(value: string | null | undefined): boolean {
  if (!value) return false;
  return screenIctTicketText(value).removed.length > 0;
}

export const ICT_CONTENT_REDACTED_CODE = 'ICT.CONTENT.REDACTED' as const;

export function contentRedactedNotice(removed: readonly IctRedactionClass[]) {
  return {
    code: ICT_CONTENT_REDACTED_CODE,
    removed: [...removed],
    message:
      'Some content looked like a password, code, token, link or personal detail and was removed before saving. If you shared a real secret, change it now.',
  };
}

/**
 * Clamp to a code-point length (PostgreSQL char_length semantics). A marker
 * can be longer than the secret it replaced, so screened text is clamped back
 * inside the DTO/DB bound instead of failing the write.
 */
export function clampCodePoints(value: string, max: number): string {
  const points = Array.from(value);
  return points.length <= max ? value : points.slice(0, max).join('');
}
