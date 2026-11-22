import type {
  Prisma,
  system_email_effects,
  system_email_purpose,
} from '@prisma/client';

export const SYSTEM_EMAIL_CLASS = 'SYSTEM_IDENTITY_EMAIL' as const;
export const SYSTEM_EMAIL_PURPOSES: readonly system_email_purpose[] = [
  'PASSWORD_RECOVERY_LINK',
  'ACCOUNT_SETUP_LINK',
  'SIGNUP_RESUME_LINK',
  'SIGNUP_VERIFICATION_CODE',
  'ONBOARDING_VERIFICATION_CODE',
];
export type SystemEmailPurpose = system_email_purpose;
export type SystemEmailOutcome = 'ACCEPTED' | 'CONFIRMED' | 'FAILED';
export type SystemEmailEffect = system_email_effects;
export type SystemEmailTransaction = Pick<
  Prisma.TransactionClient,
  | 'system_email_issuances'
  | 'system_email_effects'
  | 'system_email_audit'
  | '$queryRaw'
>;
export interface SystemEmailDatabase {
  $transaction<T>(work: (tx: SystemEmailTransaction) => Promise<T>): Promise<T>;
}

/**
 * The closed denial catalogue. A durable DENIED row carries a reason code from
 * exactly this list (the migration repeats it as a CHECK), never a message,
 * mailbox, URL or code.
 */
export const SYSTEM_EMAIL_DENIAL_REASONS = [
  'CONFIGURATION_ABSENT',
  'INVALID_CONTEXT',
  'RESOLVER_UNAVAILABLE',
  'ADMISSION_UNAVAILABLE',
  'RECHECK_MISMATCH',
  'BUDGET_EXCEEDED',
] as const;
export type SystemEmailDenialReason =
  (typeof SYSTEM_EMAIL_DENIAL_REASONS)[number];

/** An effect-less denial: purpose, keyed recipient (when known) and reason only. */
export interface SystemEmailDenial {
  readonly purpose: SystemEmailPurpose;
  readonly reason: SystemEmailDenialReason;
  /** HMAC recipient identifier; absent until a recipient was resolved. */
  readonly recipientKey?: string;
}

/**
 * The budget charge for one NEW issuance: the policy ceiling for this purpose
 * and window, plus the keyed recipient identifier the counter is held under.
 */
export interface SystemEmailBudgetCharge {
  readonly recipientKey: string;
  readonly ceiling: number;
  readonly windowSeconds: number;
}

/** One reservation, charged once, inside the transaction that creates it. */
export interface SystemEmailReservation {
  readonly purpose: SystemEmailPurpose;
  readonly sourceId: string;
  readonly generation: number;
  readonly fingerprint: string;
  readonly budget: SystemEmailBudgetCharge;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KEYED = /^[0-9a-f]{64}$/;
const MAX_CEILING = 1_000_000;
const MAX_WINDOW_SECONDS = 604_800;

export function assertSystemEmailReservation(
  purpose: SystemEmailPurpose,
  sourceId: string,
  generation: number,
  fingerprint: string,
): void {
  if (
    !SYSTEM_EMAIL_PURPOSES.includes(purpose) ||
    !UUID.test(sourceId) ||
    !Number.isInteger(generation) ||
    generation < 0 ||
    generation > 2147483647 ||
    !/^[0-9a-f]{64}$/.test(fingerprint)
  )
    throw new Error('SYSTEM_EMAIL_INVALID_RESERVATION');
}

/** No default and no unlimited mode: an inadmissible charge is refused. */
export function assertSystemEmailBudget(charge: SystemEmailBudgetCharge): void {
  if (
    !KEYED.test(charge.recipientKey) ||
    !Number.isSafeInteger(charge.ceiling) ||
    charge.ceiling < 1 ||
    charge.ceiling > MAX_CEILING ||
    !Number.isSafeInteger(charge.windowSeconds) ||
    charge.windowSeconds < 1 ||
    charge.windowSeconds > MAX_WINDOW_SECONDS
  )
    throw new Error('SYSTEM_EMAIL_INVALID_BUDGET');
}

export function assertSystemEmailDenial(denial: SystemEmailDenial): void {
  if (
    !SYSTEM_EMAIL_PURPOSES.includes(denial.purpose) ||
    !SYSTEM_EMAIL_DENIAL_REASONS.includes(denial.reason) ||
    (denial.recipientKey !== undefined && !KEYED.test(denial.recipientKey))
  )
    throw new Error('SYSTEM_EMAIL_INVALID_DENIAL');
}

/** Only this exact reservation constraint may be recovered as a replay. */
export function isIssuanceDuplicate(error: unknown): boolean {
  if (
    typeof error !== 'object' ||
    error === null ||
    !('code' in error) ||
    error.code !== 'P2002'
  )
    return false;
  if (
    !('meta' in error) ||
    typeof error.meta !== 'object' ||
    error.meta === null ||
    !('target' in error.meta)
  )
    return false;
  const target: unknown = error.meta.target;
  return (
    target === 'system_email_issuances_key' ||
    (Array.isArray(target) &&
      target.length === 3 &&
      ['purpose', 'source_id', 'generation'].every(
        (field, i) => target[i] === field,
      ))
  );
}
