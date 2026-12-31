import { Prisma } from '@prisma/client';
import type {
  SignupAction,
  SignupBudgetSubjects,
  SignupDatabase,
  SignupPolicy,
  SignupRegistration,
  SignupSql,
} from './signup.contract';

/** Durable atomic budgets and row-locked one-time proofs; never trusts caller scope. */
export class SignupStore {
  constructor(
    private readonly db: SignupDatabase,
    private readonly policyVersion: string,
  ) {}

  async charge(
    action: SignupAction,
    subjects: SignupBudgetSubjects,
    globalDigest: string,
  ): Promise<boolean> {
    return this.db.transaction(async (sql) => {
      const policy = await this.policy(sql, this.policyVersion);
      const [{ now }] = await sql.query<{ now: Date }>(
        Prisma.sql`SELECT clock_timestamp() AS now`,
      );
      let allowed = true;
      for (const dimension of ['address', 'mailbox', 'global'] as const) {
        const digest =
          dimension === 'global' ? globalDigest : subjects[dimension];
        const limit = policy[`${action}_${dimension}`];
        const [{ count }] = await sql.query<{ count: number }>(Prisma.sql`
          INSERT INTO public.self_signup_budgets (action, dimension, subject_digest, window_start, count)
          VALUES (${action}, ${dimension}, ${digest},
            to_timestamp(floor(extract(epoch FROM ${now}::timestamptz) / ${policy.window_seconds}) * ${policy.window_seconds}), 1)
          ON CONFLICT (action, dimension, subject_digest, window_start)
          DO UPDATE SET count = LEAST(self_signup_budgets.count, 2147483646) + 1
          RETURNING count`);
        if (count > limit) allowed = false;
      }
      return allowed;
    });
  }

  async reserve(
    id: string,
    subjectId: string,
    email: string,
    creationDigest: string,
  ): Promise<SignupRegistration | null> {
    return this.db.transaction(async (sql) => {
      const policy = await this.policy(sql, this.policyVersion);
      const rows = await sql.query<SignupRegistration>(Prisma.sql`
        INSERT INTO public.self_signup_registrations
          (id, subject_id, email, policy_version, creation_digest, expires_at)
        VALUES (${id}::uuid, ${subjectId}::uuid, ${email}, ${policy.version}, ${creationDigest},
          clock_timestamp() + ${policy.registration_ttl_seconds} * interval '1 second')
        ON CONFLICT (email) DO NOTHING RETURNING *`);
      return rows[0] ?? null;
    });
  }

  readEmail(email: string): Promise<SignupRegistration | null> {
    return this.db.transaction(async (sql) => {
      const rows = await sql.query<SignupRegistration>(Prisma.sql`
        SELECT * FROM public.self_signup_registrations WHERE email = ${email}
        AND expires_at > clock_timestamp() LIMIT 1`);
      return rows[0] ?? null;
    });
  }

  read(id: string): Promise<SignupRegistration | null> {
    return this.db.transaction(async (sql) => {
      const rows = await sql.query<SignupRegistration>(Prisma.sql`
        SELECT * FROM public.self_signup_registrations WHERE id = ${id}::uuid LIMIT 1`);
      return rows[0] ?? null;
    });
  }

  readChallenge(challengeId: string): Promise<SignupRegistration | null> {
    return this.db.transaction(async (sql) => {
      const rows = await sql.query<SignupRegistration>(Prisma.sql`
        SELECT * FROM public.self_signup_registrations
        WHERE challenge_id = ${challengeId}::uuid LIMIT 1`);
      return rows[0] ?? null;
    });
  }

  delivery(challengeId: string): Promise<SignupRegistration | null> {
    return this.db.transaction(async (sql) => {
      const rows = await sql.query<SignupRegistration>(Prisma.sql`
        SELECT * FROM public.self_signup_registrations
        WHERE challenge_id = ${challengeId}::uuid AND state = 'pending'
          AND expires_at > clock_timestamp() AND code_expires_at > clock_timestamp()
        LIMIT 1`);
      return rows[0] ?? null;
    });
  }

  async issue(
    id: string,
    challengeId: string,
    digest: string,
  ): Promise<SignupRegistration | null> {
    return this.db.transaction(async (sql) => {
      const rows = await sql.query<SignupRegistration>(Prisma.sql`
        SELECT * FROM public.self_signup_registrations WHERE id = ${id}::uuid FOR UPDATE`);
      const row = rows[0];
      if (!row || !['creating', 'pending'].includes(row.state)) return null;
      const policy = await this.policy(sql, row.policy_version);
      const updated = await sql.query<SignupRegistration>(Prisma.sql`
        UPDATE public.self_signup_registrations SET state = 'pending',
          challenge_id = ${challengeId}::uuid, code_digest = ${digest}, attempts = 0,
          code_expires_at = LEAST(expires_at, clock_timestamp() + ${policy.challenge_ttl_seconds} * interval '1 second'),
          issued_at = clock_timestamp()
        WHERE id = ${id}::uuid AND expires_at > clock_timestamp()
          AND (issued_at IS NULL OR issued_at <= clock_timestamp() - ${policy.resend_cooldown_seconds} * interval '1 second')
        RETURNING *`);
      return updated[0] ?? null;
    });
  }

  async claim(
    challengeId: string,
    digest: string,
  ): Promise<SignupRegistration | null> {
    return this.db.transaction(async (sql) => {
      const rows = await sql.query<SignupRegistration>(Prisma.sql`
        SELECT * FROM public.self_signup_registrations WHERE challenge_id = ${challengeId}::uuid FOR UPDATE`);
      const row = rows[0];
      if (!row || row.state !== 'pending') return null;
      const policy = await this.policy(sql, row.policy_version);
      const updated = await sql.query<SignupRegistration>(Prisma.sql`
        UPDATE public.self_signup_registrations SET attempts = attempts + 1,
          state = CASE WHEN code_digest = ${digest} THEN 'confirming' ELSE 'pending' END
        WHERE id = ${row.id}::uuid AND state = 'pending'
          AND expires_at > clock_timestamp() AND code_expires_at > clock_timestamp()
          AND attempts < ${policy.attempt_limit}
        RETURNING *`);
      return updated[0]?.state === 'confirming' ? updated[0] : null;
    });
  }

  async complete(id: string, subjectId: string): Promise<boolean> {
    return this.db.transaction(async (sql) => {
      const updated = await sql.query<{ id: string }>(Prisma.sql`
        UPDATE public.self_signup_registrations SET state = 'confirmed', verified_at = clock_timestamp()
        WHERE id = ${id}::uuid AND subject_id = ${subjectId}::uuid AND state = 'confirming'
        RETURNING id`);
      return updated.length === 1;
    });
  }

  private async policy(sql: SignupSql, version: string): Promise<SignupPolicy> {
    const rows = await sql.query<SignupPolicy>(Prisma.sql`
      SELECT * FROM public.self_signup_policies WHERE version = ${version} LIMIT 1`);
    if (!rows[0]) throw new Error('SELF_SIGNUP_POLICY_UNAVAILABLE');
    return rows[0];
  }
}
