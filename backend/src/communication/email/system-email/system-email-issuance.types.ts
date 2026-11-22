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
  'system_email_issuances' | 'system_email_effects' | 'system_email_audit'
>;
export interface SystemEmailDatabase {
  $transaction<T>(work: (tx: SystemEmailTransaction) => Promise<T>): Promise<T>;
}

export function assertSystemEmailReservation(
  purpose: SystemEmailPurpose,
  sourceId: string,
  generation: number,
  fingerprint: string,
): void {
  if (
    !SYSTEM_EMAIL_PURPOSES.includes(purpose) ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      sourceId,
    ) ||
    !Number.isInteger(generation) ||
    generation < 0 ||
    generation > 2147483647 ||
    !/^[0-9a-f]{64}$/.test(fingerprint)
  )
    throw new Error('SYSTEM_EMAIL_INVALID_RESERVATION');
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
