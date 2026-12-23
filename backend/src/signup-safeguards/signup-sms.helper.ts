import { Prisma } from '@prisma/client';
import type { SignupDatabase } from './signup-safeguards.ports';

export interface SignupSmsSpend {
  id: string;
  claimId: string;
  count: number;
  /** Derived from the authorized sender's school scope, never an HTTP body. */
  tenantId: string;
  schoolId: string;
}
export async function spendSignupSms(
  database: SignupDatabase,
  input: SignupSmsSpend,
): Promise<boolean> {
  if (!Number.isSafeInteger(input.count) || input.count < 1) {
    throw new Error('SIGNUP_SMS_COUNT_INVALID');
  }
  return database.transaction(async (sql) => {
    await sql.query(Prisma.sql`SELECT pg_advisory_xact_lock(22133003)::text`);
    // The column counts SMS units; it is not money.
    const replay = await sql.query<{
      claim_id: string;
      units: number;
    }>(Prisma.sql`
      SELECT claim_id, amount AS units FROM public.signup_safeguard_sms_spends
      WHERE id = ${input.id}::uuid AND tenant_id = ${input.tenantId}::uuid
        AND school_id = ${input.schoolId}::uuid`);
    if (replay.rows[0]) {
      if (
        replay.rows[0].claim_id !== input.claimId ||
        replay.rows[0].units !== input.count
      )
        throw new Error('SIGNUP_SMS_REPLAY_CONFLICT');
      return true;
    }
    const { rows } = await sql.query<{ id: string }>(Prisma.sql`
      UPDATE public.signup_safeguard_trial_claims SET sms_used = sms_used + ${input.count}
      WHERE id = ${input.claimId}::uuid AND sms_used + ${input.count} <= sms_allowance
        AND tenant_id = ${input.tenantId}::uuid AND school_id = ${input.schoolId}::uuid
      RETURNING id`);
    if (!rows[0]) return false;
    await sql.query(Prisma.sql`
      INSERT INTO public.signup_safeguard_sms_spends (id, claim_id, amount, tenant_id, school_id)
      VALUES (${input.id}::uuid, ${input.claimId}::uuid, ${input.count},
        ${input.tenantId}::uuid, ${input.schoolId}::uuid)`);
    return true;
  });
}
