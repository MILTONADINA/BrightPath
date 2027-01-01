import { Prisma } from '@prisma/client';
import type { SignupSql } from './signup-safeguards.ports';

export const SIGNUP_DIMENSIONS = [
  'address',
  'mailbox',
  'device',
  'global',
] as const;
export type SignupDimension = (typeof SIGNUP_DIMENSIONS)[number];
export interface SignupPolicy {
  version: string;
  windowSeconds: number;
  limits: Record<SignupDimension, number>;
  unconfirmedSeconds: number;
  confirmedWithoutSchoolSeconds: number;
  continuationSeconds: number;
  trialSmsAllowance: number;
}

export function validateSignupPolicy(policy: SignupPolicy): void {
  const positive = [
    policy.windowSeconds,
    policy.unconfirmedSeconds,
    policy.confirmedWithoutSchoolSeconds,
    policy.continuationSeconds,
    ...SIGNUP_DIMENSIONS.map((dimension) => policy.limits[dimension]),
  ];
  if (
    !/^[a-z0-9-]{1,80}$/.test(policy.version) ||
    positive.some(
      (value) =>
        !Number.isSafeInteger(value) || value < 1 || value > 2147483647,
    ) ||
    !Number.isSafeInteger(policy.trialSmsAllowance) ||
    policy.trialSmsAllowance < 0 ||
    policy.trialSmsAllowance > 2147483647
  ) {
    throw new Error('SIGNUP_POLICY_INVALID');
  }
}
export async function readSignupPolicy(
  sql: SignupSql,
  version: string,
): Promise<SignupPolicy> {
  const { rows } = await sql.query<{ data: SignupPolicy }>(Prisma.sql`
    SELECT data FROM public.signup_safeguard_policies WHERE version = ${version}`);
  if (!rows[0]) throw new Error('SIGNUP_POLICY_UNAVAILABLE');
  validateSignupPolicy(rows[0].data);
  return rows[0].data;
}
export async function signupNow(sql: SignupSql): Promise<Date> {
  const { rows } = await sql.query<{ now: Date }>(
    Prisma.sql`SELECT clock_timestamp() AS now`,
  );
  return rows[0].now;
}
/**
 * Version 1 of `signup_safeguard_audit.details` (FR-008): the keys each action
 * records. An action that is not named here records none.
 */
const AUDIT_DETAIL_KEYS: Readonly<Record<string, readonly string[]>> = {
  'signup.second_trial_authorized': ['actorId', 'decisionId', 'reason'],
  'signup.trial_reserved': ['claimId'],
};

export function requireAuditDetails(
  action: string,
  details: Readonly<Record<string, unknown>>,
): void {
  const expected = [...(AUDIT_DETAIL_KEYS[action] ?? [])].sort().join(',');
  if (Object.keys(details).sort().join(',') !== expected) {
    throw new Error('SIGNUP_AUDIT_DETAILS_INVALID');
  }
}

export async function signupAudit(
  sql: SignupSql,
  action: string,
  registrationId: string | null,
  details: Record<string, unknown> = {},
): Promise<void> {
  requireAuditDetails(action, details);
  await sql.query(Prisma.sql`
    INSERT INTO public.signup_safeguard_audit (action, registration_id, details)
    VALUES (${action}, ${registrationId}::uuid, ${JSON.stringify(details)}::jsonb)`);
}
