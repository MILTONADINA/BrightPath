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
    await sql.query('SELECT pg_advisory_xact_lock(22133003)::text');
    // The column counts SMS units; it is not money.
    const replay = await sql.query<{ claim_id: string; units: number }>(
      `SELECT claim_id, amount AS units FROM public.signup_safeguard_sms_spends
       WHERE id = $1 AND tenant_id = $2 AND school_id = $3`,
      [input.id, input.tenantId, input.schoolId],
    );
    if (replay.rows[0]) {
      if (
        replay.rows[0].claim_id !== input.claimId ||
        replay.rows[0].units !== input.count
      )
        throw new Error('SIGNUP_SMS_REPLAY_CONFLICT');
      return true;
    }
    const { rows } = await sql.query<{ id: string }>(
      `UPDATE public.signup_safeguard_trial_claims SET sms_used = sms_used + $2
       WHERE id = $1 AND sms_used + $2 <= sms_allowance
       AND tenant_id = $3 AND school_id = $4 RETURNING id`,
      [input.claimId, input.count, input.tenantId, input.schoolId],
    );
    if (!rows[0]) return false;
    await sql.query(
      `INSERT INTO public.signup_safeguard_sms_spends (id, claim_id, amount, tenant_id, school_id)
       VALUES ($1,$2,$3,$4,$5)`,
      [input.id, input.claimId, input.count, input.tenantId, input.schoolId],
    );
    return true;
  });
}
