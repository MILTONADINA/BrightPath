import {
  assertSignupPractice,
  type SignupCheckpoint,
  type SignupDatabase,
  type SignupIdentityPort,
  type SignupPractice,
  type SignupRegistration,
  type SignupStep,
} from './signup-safeguards.ports';
import {
  readSignupPolicy,
  signupAudit,
  signupNow,
} from './signup-policy.helper';
import {
  liveSignup,
  requireSignupCheckpoint,
  signupOwner,
} from './signup-progress.helper';
import { Prisma } from '@prisma/client';

export class SignupProgressService {
  constructor(
    private readonly database: SignupDatabase,
    private readonly identities: SignupIdentityPort,
    private readonly runtime: SignupPractice,
  ) {}

  async register(input: {
    id: string;
    mailbox: string;
    reservationId: string;
  }): Promise<SignupRegistration> {
    assertSignupPractice(this.runtime);
    const digest = this.identities.digest(
      'mailbox',
      input.mailbox.trim().toLowerCase(),
    );
    return this.database.transaction(async (sql) => {
      const reserved = await sql.query<{ policy_version: string }>(Prisma.sql`
        SELECT policy_version FROM public.signup_safeguard_reservations
        WHERE id = ${input.reservationId}::uuid AND mailbox_digest = ${digest}
          AND purpose = 'registration' AND expires_at > clock_timestamp()`);
      if (!reserved.rows[0]) throw new Error('SIGNUP_RESERVATION_REQUIRED');
      const policy = await readSignupPolicy(
        sql,
        reserved.rows[0].policy_version,
      );
      const now = await signupNow(sql);
      const expires = new Date(
        now.getTime() + policy.unconfirmedSeconds * 1000,
      );
      await sql.query(Prisma.sql`
        INSERT INTO public.signup_safeguard_registrations
        (id, mailbox_digest, policy_version, reservation_id, expires_at)
        VALUES (${input.id}::uuid, ${digest}, ${policy.version},
          ${input.reservationId}::uuid, ${expires})
        ON CONFLICT (id) DO NOTHING`);
      const row = await liveSignup(sql, input.id);
      if (
        row.mailbox_digest !== digest ||
        row.policy_version !== policy.version
      ) {
        throw new Error('SIGNUP_REGISTRATION_CONFLICT');
      }
      return row;
    });
  }

  async confirm(id: string): Promise<SignupRegistration> {
    assertSignupPractice(this.runtime);
    return this.database.transaction(async (sql) => {
      const row = await liveSignup(sql, id);
      const subject = await signupOwner(this.identities, row);
      if (row.subject_id !== null) return row;
      const policy = await readSignupPolicy(sql, row.policy_version);
      const now = await signupNow(sql);
      const expires = new Date(
        now.getTime() + policy.confirmedWithoutSchoolSeconds * 1000,
      );
      const { rows } = await sql.query<SignupRegistration>(Prisma.sql`
        UPDATE public.signup_safeguard_registrations
        SET subject_id = ${subject}::uuid, step = 'school_details',
          expires_at = ${expires}, revision = revision + 1
        WHERE id = ${id}::uuid RETURNING *`);
      await signupAudit(sql, 'signup.confirmed', id);
      return rows[0];
    });
  }

  async checkpoint(input: {
    id: string;
    revision: number;
    step: Exclude<SignupStep, 'confirm_email'>;
    checkpoint: SignupCheckpoint;
  }): Promise<SignupRegistration> {
    assertSignupPractice(this.runtime);
    if (
      !['school_details', 'quote', 'payment_pending', 'complete'].includes(
        input.step,
      )
    )
      throw new Error('SIGNUP_CHECKPOINT_INVALID');
    requireSignupCheckpoint(input.checkpoint);
    return this.database.transaction(async (sql) => {
      const row = await liveSignup(sql, input.id);
      await signupOwner(this.identities, row);
      if (!row.subject_id || row.revision !== input.revision) {
        throw new Error('SIGNUP_PROGRESS_CONFLICT');
      }
      const { rows } = await sql.query<SignupRegistration>(Prisma.sql`
        UPDATE public.signup_safeguard_registrations
        SET step = ${input.step},
          checkpoint = ${JSON.stringify(input.checkpoint)}::jsonb,
          revision = revision + 1
        WHERE id = ${input.id}::uuid RETURNING *`);
      return rows[0];
    });
  }

  async attachSchool(id: string): Promise<void> {
    assertSignupPractice(this.runtime);
    return this.database.transaction(async (sql) => {
      const row = await liveSignup(sql, id);
      await signupOwner(this.identities, row);
      if (!row.subject_id) throw new Error('SIGNUP_CONFIRMATION_REQUIRED');
      const binding = await this.identities.schoolBinding(id);
      if (
        row.tenant_id &&
        (row.tenant_id !== binding.tenantId ||
          row.school_id !== binding.schoolId)
      ) {
        throw new Error('SIGNUP_SCHOOL_BINDING_CONFLICT');
      }
      await sql.query(Prisma.sql`
        UPDATE public.signup_safeguard_registrations
        SET tenant_id = ${binding.tenantId}::uuid,
          school_id = ${binding.schoolId}::uuid
        WHERE id = ${id}::uuid`);
      await signupAudit(sql, 'signup.school_bound', id);
    });
  }
}
