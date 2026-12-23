import {
  assertSignupPractice,
  type SignupDatabase,
  type SignupPractice,
} from './signup-safeguards.ports';
import { signupAudit } from './signup-policy.helper';

/** Expiry is non-destructive. Provider identities and school data are never deleted. */
export class SignupReaperService {
  constructor(
    private readonly database: SignupDatabase,
    private readonly runtime: SignupPractice,
  ) {}

  async reap(input: { limit: number; dryRun: boolean }) {
    assertSignupPractice(this.runtime);
    if (
      !Number.isInteger(input.limit) ||
      input.limit < 1 ||
      input.limit > 100
    ) {
      throw new Error('SIGNUP_REAPER_LIMIT_INVALID');
    }
    return this.database.transaction(async (sql) => {
      const { rows } = await sql.query<{
        id: string;
        subject_id: string | null;
      }>(
        `SELECT id, subject_id FROM public.signup_safeguard_registrations
         WHERE status = 'pending' AND tenant_id IS NULL AND school_id IS NULL
         AND expires_at <= clock_timestamp()
         ORDER BY expires_at, id LIMIT $1 FOR UPDATE SKIP LOCKED`,
        [input.limit],
      );
      const actions = [];
      for (const row of rows) {
        const action = row.subject_id
          ? 'signup.confirmed_expired'
          : 'signup.unconfirmed_expired';
        if (!input.dryRun) {
          await sql.query(
            `UPDATE public.signup_safeguard_registrations SET status = 'expired'
             WHERE id = $1 AND tenant_id IS NULL AND school_id IS NULL`,
            [row.id],
          );
          await sql.query(
            `UPDATE public.signup_safeguard_continuations SET invalidated_at = clock_timestamp()
             WHERE registration_id = $1 AND invalidated_at IS NULL AND consumed_at IS NULL`,
            [row.id],
          );
          await signupAudit(sql, action, row.id);
        }
        actions.push({ action, registrationId: row.id, dryRun: input.dryRun });
      }
      return actions;
    });
  }
}
