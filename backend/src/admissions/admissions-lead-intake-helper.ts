import { createHash } from 'node:crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AdmissionsLeadChannel } from './dto/admissions-lead-submit.dto';

/** Provisional abuse budgets from the spec API table (LB-34 calibrates them). */
export const LEAD_CONTACT_DAILY_BUDGET = 5;
export const LEAD_CONTACT_WINDOW_SECONDS = 86_400;
export const LEAD_GLOBAL_HOURLY_CEILING = 200;
export const LEAD_GLOBAL_WINDOW_SECONDS = 3_600;

/**
 * The one refusal a public submission can get, whatever the reason: no policy, no
 * school mapping, wrong channel or notice, minor, malformed or malicious input, or a
 * full inbox. It names no cause, so it reveals nothing about the school or contact.
 */
export function leadNotAccepted(): DomainException {
  return new DomainException(
    ErrorCode.ADMISSIONS_LEAD_NOT_ACCEPTED,
    'The submission could not be accepted.',
  );
}

export function leadAbuseBudgetExceeded(): DomainException {
  return new DomainException(
    ErrorCode.ADMISSIONS_LEAD_ABUSE_BUDGET_EXCEEDED,
    'Too many submissions. Please try again later.',
  );
}

/** True for a control character or an angle bracket (markup), which no name or contact may hold. */
function hasControlOrMarkup(value: string): boolean {
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    if (code < 0x20 || code === 0x7f || char === '<' || char === '>') {
      return true;
    }
  }
  return false;
}

// The domain's first character is any non-space, non-`@` character and
// `[^\s@.]*` stops at the first dot after it, so this accepts what
// /^[^\s@]{1,64}@[^\s@]+\.[^\s@]+$/ accepts without its quadratic
// backtracking on a long dotted value (CWE-1333, SEC-F21 sibling).
const EMAIL = /^[^\s@]{1,64}@[^\s@][^\s@.]*\.[^\s@]+$/;
const NUMBER = /^\+?[0-9]{7,15}$/;

/** Trimmed single-spaced name, or null when it is empty or carries control or markup characters. */
export function normalizeLeadName(value: string): string | null {
  const name = value.trim().replace(/\s+/g, ' ');
  if (name.length === 0 || hasControlOrMarkup(name)) return null;
  return name;
}

/** Channel-shaped contact value in one canonical form, or null when malformed. */
export function normalizeLeadContact(
  channel: AdmissionsLeadChannel,
  value: string,
): string | null {
  const trimmed = value.trim();
  if (hasControlOrMarkup(trimmed)) return null;
  if (channel === 'EMAIL') {
    const email = trimmed.toLowerCase();
    return EMAIL.test(email) ? email : null;
  }
  const number = trimmed.replace(/[\s().-]/g, '');
  return NUMBER.test(number) ? number : null;
}

/**
 * Digest that makes the same contact, for the same school, purpose and channel,
 * one lead. It is stored beside the contact value it summarises and used as the
 * abuse-budget key, so no raw contact value reaches a counter row.
 */
export function leadIntakeDigest(
  tenantId: string,
  organizationId: string,
  purpose: string,
  channel: AdmissionsLeadChannel,
  normalizedContact: string,
): string {
  return createHash('sha256')
    .update(
      [tenantId, organizationId, purpose, channel, normalizedContact].join('|'),
    )
    .digest('hex');
}

export function addDays(from: Date, days: number): Date {
  return new Date(from.getTime() + days * 86_400_000);
}
