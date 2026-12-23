import { Prisma } from '@prisma/client';
import {
  ceremonyDigest,
  createCeremonyToken,
  isCeremonyToken,
} from '../auth/web-ceremonies/ceremony-digest.helper';
import {
  assertSignupPractice,
  SIGNUP_CONTINUATION_REPLY,
  type SignupDatabase,
  type SignupDeliveryPort,
  type SignupIdentityPort,
  type SignupPractice,
} from './signup-safeguards.ports';
import {
  readSignupPolicy,
  signupAudit,
  signupNow,
} from './signup-policy.helper';
import { liveSignup } from './signup-progress.helper';

/** A continuation returns saved progress, never a school login or an entitlement. */
export class SignupContinuationService {
  constructor(
    private readonly database: SignupDatabase,
    private readonly identities: SignupIdentityPort,
    private readonly delivery: SignupDeliveryPort,
    private readonly runtime: SignupPractice,
  ) {}

  async issue(input: { mailbox: string; reservationId: string }) {
    assertSignupPractice(this.runtime);
    try {
      return await this.issuePrivate(input);
    } catch {
      // Store/issuance/audit failures must not become account-existence signals.
      // The integration owner supplies payload-free availability monitoring.
      return SIGNUP_CONTINUATION_REPLY;
    }
  }

  private async issuePrivate(input: {
    mailbox: string;
    reservationId: string;
  }) {
    const mailbox = input.mailbox.trim().toLowerCase();
    const digest = this.identities.digest('mailbox', mailbox);
    const continuation = createCeremonyToken();
    const issued = await this.database.transaction(async (sql) => {
      // `::text`: Prisma cannot read a void column (INV-CONC-037).
      await sql.query(Prisma.sql`SELECT pg_advisory_xact_lock(22133002)::text`);
      // Claim the cost reservation once, even for absent mailboxes. A retry may
      // not rotate or deliver a second link for the same expensive-effect budget.
      const reservation = await sql.query<{ id: string }>(Prisma.sql`
        UPDATE public.signup_safeguard_reservations SET continuation_requested = true
        WHERE id = ${input.reservationId}::uuid AND mailbox_digest = ${digest}
          AND purpose = 'continuation' AND expires_at > clock_timestamp()
          AND NOT continuation_requested RETURNING id`);
      if (!reservation.rows[0]) return null;
      const candidates = await sql.query<{ id: string }>(Prisma.sql`
        SELECT id FROM public.signup_safeguard_registrations
        WHERE mailbox_digest = ${digest} AND status = 'pending' AND step <> 'complete'
          AND (tenant_id IS NOT NULL OR expires_at > clock_timestamp()) FOR UPDATE`);
      if (!candidates.rows[0]) return null;
      const row = await liveSignup(sql, candidates.rows[0].id);
      const policy = await readSignupPolicy(sql, row.policy_version);
      const now = await signupNow(sql);
      const expiry = now.getTime() + policy.continuationSeconds * 1000;
      const expiresAt = new Date(
        row.tenant_id ? expiry : Math.min(expiry, row.expires_at.getTime()),
      );
      await sql.query(Prisma.sql`
        UPDATE public.signup_safeguard_continuations SET invalidated_at = ${now}
        WHERE registration_id = ${row.id}::uuid
          AND consumed_at IS NULL AND invalidated_at IS NULL`);
      await sql.query(Prisma.sql`
        INSERT INTO public.signup_safeguard_continuations
        (id, registration_id, digest, expires_at)
        VALUES (${input.reservationId}::uuid, ${row.id}::uuid,
          ${ceremonyDigest('signup-continuation', continuation)}, ${expiresAt})`);
      await signupAudit(sql, 'signup.continuation_issued', row.id);
      return { id: row.id, expiresAt };
    });
    if (issued) {
      try {
        await this.delivery.deliver({
          mailbox,
          continuation,
          expiresAt: issued.expiresAt,
        });
      } catch {
        // Do not disclose transport outcome or account existence to the caller.
        await this.database.transaction((sql) =>
          signupAudit(sql, 'signup.delivery_unavailable', issued.id),
        );
      }
    }
    return SIGNUP_CONTINUATION_REPLY;
  }

  async consume(continuation: string) {
    assertSignupPractice(this.runtime);
    if (!isCeremonyToken(continuation))
      throw new Error('SIGNUP_CONTINUATION_INVALID');
    return this.database.transaction(async (sql) => {
      // Order matches issuance/reaping: never lock a continuation before its
      // registration (otherwise issue-vs-consume can deadlock).
      await sql.query(Prisma.sql`SELECT pg_advisory_xact_lock(22133002)::text`);
      const { rows } = await sql.query<{
        registration_id: string;
        id: string;
      }>(Prisma.sql`
        SELECT id, registration_id FROM public.signup_safeguard_continuations
        WHERE digest = ${ceremonyDigest('signup-continuation', continuation)}
          AND consumed_at IS NULL AND invalidated_at IS NULL
          AND expires_at > clock_timestamp()`);
      if (!rows[0]) throw new Error('SIGNUP_CONTINUATION_INVALID');
      const row = await liveSignup(sql, rows[0].registration_id);
      const consumed = await sql.query<{ id: string }>(Prisma.sql`
        UPDATE public.signup_safeguard_continuations SET consumed_at = clock_timestamp()
        WHERE id = ${rows[0].id}::uuid AND consumed_at IS NULL AND invalidated_at IS NULL
          AND expires_at > clock_timestamp() RETURNING id`);
      if (!consumed.rows[0]) throw new Error('SIGNUP_CONTINUATION_INVALID');
      await signupAudit(sql, 'signup.continuation_consumed', row.id);
      return {
        registrationId: row.id,
        step: row.step,
        revision: row.revision,
        checkpoint: row.checkpoint,
      };
    });
  }
}
