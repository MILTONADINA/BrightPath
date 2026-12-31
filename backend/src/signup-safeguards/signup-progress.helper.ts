import type {
  SignupIdentityPort,
  SignupRegistration,
  SignupSql,
} from './signup-safeguards.ports';
import { Prisma } from '@prisma/client';
import { signupNow } from './signup-policy.helper';

/**
 * Version 1 of `signup_safeguard_registrations.checkpoint` (FR-008): two opaque
 * provider-neutral references and nothing else.
 */
export function requireSignupCheckpoint(checkpoint: object): void {
  if (
    Object.keys(checkpoint).sort().join(',') !== 'paymentAttemptRef,quoteRef' ||
    Object.values(checkpoint).some(
      (value) =>
        value !== null && (typeof value !== 'string' || value.length > 200),
    )
  ) {
    throw new Error('SIGNUP_CHECKPOINT_INVALID');
  }
}

export async function liveSignup(
  sql: SignupSql,
  id: string,
  allowComplete = false,
): Promise<SignupRegistration> {
  const { rows } = await sql.query<SignupRegistration>(Prisma.sql`
    SELECT * FROM public.signup_safeguard_registrations
    WHERE id = ${id}::uuid FOR UPDATE`);
  const now = await signupNow(sql);
  const row = rows[0];
  if (
    !row ||
    row.status !== 'pending' ||
    (!row.tenant_id && row.expires_at <= now) ||
    (row.step === 'complete' && !allowComplete)
  ) {
    throw new Error('SIGNUP_CONTINUATION_INVALID');
  }
  return row;
}
export async function signupOwner(
  identities: SignupIdentityPort,
  row: SignupRegistration,
): Promise<string> {
  const proof = await identities.verifiedOwner(row.id);
  if (
    proof.mailboxDigest !== row.mailbox_digest ||
    (row.subject_id !== null && proof.subjectId !== row.subject_id)
  ) {
    throw new Error('SIGNUP_OWNER_PROOF_INVALID');
  }
  return proof.subjectId;
}
