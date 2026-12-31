import { Prisma } from '@prisma/client';
import { ceremonyDigest } from '../auth/web-ceremonies/ceremony-digest.helper';
import {
  assertSignupPractice,
  type SignupDatabase,
  type SignupIdentityPort,
  type SignupPractice,
} from './signup-safeguards.ports';
import {
  readSignupPolicy,
  SIGNUP_DIMENSIONS,
  signupNow,
  validateSignupPolicy,
  type SignupPolicy,
} from './signup-policy.helper';

/** Reserve before creating provider users, sending mail or provisioning schools. */
export class SignupBudgetsService {
  constructor(
    private readonly database: SignupDatabase,
    private readonly identities: SignupIdentityPort,
    private readonly runtime: SignupPractice,
  ) {}

  async publish(policy: SignupPolicy): Promise<void> {
    assertSignupPractice(this.runtime);
    validateSignupPolicy(policy);
    await this.database.transaction(async (sql) => {
      await sql.query(Prisma.sql`
        INSERT INTO public.signup_safeguard_policies (version, data)
        VALUES (${policy.version}, ${JSON.stringify(policy)}::jsonb)`);
    });
  }

  async reserve(input: {
    requestId: string;
    purpose: 'registration' | 'continuation';
    policyVersion: string;
    address: string;
    mailbox: string;
    deviceHandle: string;
  }): Promise<{ admitted: boolean }> {
    assertSignupPractice(this.runtime);
    const device = await this.identities.device(input.deviceHandle);
    if (
      !input.address ||
      !input.mailbox.trim() ||
      !device ||
      !['registration', 'continuation'].includes(input.purpose)
    ) {
      throw new Error('SIGNUP_BUDGET_IDENTITY_REQUIRED');
    }
    const subjects = {
      address: this.identities.digest('address', input.address),
      mailbox: this.identities.digest(
        'mailbox',
        input.mailbox.trim().toLowerCase(),
      ),
      device: this.identities.digest('device', device),
      global: 'platform',
    };
    const fingerprint = ceremonyDigest(
      'signup-budget-reservation',
      JSON.stringify([input.policyVersion, input.purpose, subjects]),
    );
    return this.database.transaction(async (sql) => {
      // A global budget already serializes admissions. Lock before loading clock
      // and counters so independent instances cannot oversubscribe any dimension.
      // `::text`: Prisma cannot read a void column (INV-CONC-037).
      await sql.query(Prisma.sql`SELECT pg_advisory_xact_lock(22133001)::text`);
      const policy = await readSignupPolicy(sql, input.policyVersion);
      const replay = await sql.query<{ fingerprint: string; expires_at: Date }>(
        Prisma.sql`SELECT fingerprint, expires_at
          FROM public.signup_safeguard_reservations WHERE id = ${input.requestId}::uuid`,
      );
      if (replay.rows[0]) {
        if (replay.rows[0].fingerprint !== fingerprint) {
          throw new Error('SIGNUP_RESERVATION_CONFLICT');
        }
        return { admitted: replay.rows[0].expires_at > (await signupNow(sql)) };
      }
      const now = await signupNow(sql);
      const bucket = Math.floor(now.getTime() / (policy.windowSeconds * 1000));
      for (const dimension of SIGNUP_DIMENSIONS) {
        const counter = await sql.query<{ used: number }>(Prisma.sql`
          SELECT used FROM public.signup_safeguard_budgets
          WHERE version = ${policy.version} AND dimension = ${dimension}
            AND identity_digest = ${subjects[dimension]} AND bucket = ${bucket}`);
        if ((counter.rows[0]?.used ?? 0) >= policy.limits[dimension]) {
          return { admitted: false };
        }
      }
      for (const dimension of SIGNUP_DIMENSIONS) {
        await sql.query(Prisma.sql`
          INSERT INTO public.signup_safeguard_budgets
          (version, dimension, identity_digest, bucket, used)
          VALUES (${policy.version}, ${dimension}, ${subjects[dimension]}, ${bucket}, 1)
          ON CONFLICT (version, dimension, identity_digest, bucket)
          DO UPDATE SET used = public.signup_safeguard_budgets.used + 1`);
      }
      await sql.query(Prisma.sql`
        INSERT INTO public.signup_safeguard_reservations
        (id, fingerprint, policy_version, mailbox_digest, purpose, expires_at)
        VALUES (${input.requestId}::uuid, ${fingerprint}, ${policy.version},
          ${subjects.mailbox}, ${input.purpose},
          ${new Date((bucket + 1) * policy.windowSeconds * 1000)})`);
      return { admitted: true };
    });
  }
}
