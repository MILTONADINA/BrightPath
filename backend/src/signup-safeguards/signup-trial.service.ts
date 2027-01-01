import { Prisma } from '@prisma/client';
import {
  assertSignupPractice,
  type SignupDatabase,
  type SignupIdentityPort,
  type SignupOperatorPort,
  type SignupPractice,
  type SignupSql,
  type SignupTrialClaim,
} from './signup-safeguards.ports';
import { readSignupPolicy, signupAudit } from './signup-policy.helper';
import { liveSignup, signupOwner } from './signup-progress.helper';
import { spendSignupSms, type SignupSmsSpend } from './signup-sms.helper';

/** Eligibility reservation for BP-SAAS-TRIAL-001, NOT trial activation itself. */
export class SignupTrialService {
  constructor(
    private readonly database: SignupDatabase,
    private readonly identities: SignupIdentityPort,
    private readonly operators: SignupOperatorPort,
    private readonly runtime: SignupPractice,
  ) {}

  async allowSecondTrial(input: {
    id: string;
    registrationId: string;
    actorId: string;
    reason: string;
  }): Promise<void> {
    assertSignupPractice(this.runtime);
    if (!input.actorId || !input.reason.trim() || input.reason.length > 1000) {
      throw new Error('SIGNUP_OPERATOR_REASON_REQUIRED');
    }
    await this.database.transaction(async (sql) => {
      const scope = await this.scope(sql, input.registrationId);
      await this.operators.authorize({
        actorId: input.actorId,
        reason: input.reason,
        schoolDigest: scope.schoolDigest,
        mailboxDigest: scope.row.mailbox_digest,
      });
      await sql.query(Prisma.sql`
        INSERT INTO public.signup_safeguard_trial_decisions
        (id, school_digest, mailbox_digest, actor_id, reason)
        VALUES (${input.id}::uuid, ${scope.schoolDigest}, ${scope.row.mailbox_digest},
          ${input.actorId}::uuid, ${input.reason})`);
      await signupAudit(
        sql,
        'signup.second_trial_authorized',
        input.registrationId,
        {
          decisionId: input.id,
          actorId: input.actorId,
          reason: input.reason,
        },
      );
    });
  }

  /** Caller must use its school-open/entitlement transaction for atomic admission. */
  async claimInTransaction(
    sql: SignupSql,
    input: {
      id: string;
      registrationId: string;
      decisionId?: string;
    },
  ): Promise<SignupTrialClaim> {
    assertSignupPractice(this.runtime);
    await sql.query(Prisma.sql`SELECT pg_advisory_xact_lock(22133003)::text`);
    const replay = await sql.query<SignupTrialClaim>(Prisma.sql`
      SELECT * FROM public.signup_safeguard_trial_claims WHERE id = ${input.id}::uuid`);
    const scope = await this.scope(
      sql,
      input.registrationId,
      Boolean(replay.rows[0]),
    );
    if (replay.rows[0]) {
      if (replay.rows[0].registration_id !== input.registrationId) {
        throw new Error('SIGNUP_TRIAL_REPLAY_CONFLICT');
      }
      return replay.rows[0];
    }
    const previous = await sql.query<{ id: string }>(Prisma.sql`
      SELECT id FROM public.signup_safeguard_trial_claims
      WHERE school_digest = ${scope.schoolDigest}
        OR mailbox_digest = ${scope.row.mailbox_digest} LIMIT 1`);
    if (previous.rows[0]) {
      const decision = await sql.query<{ id: string }>(Prisma.sql`
        UPDATE public.signup_safeguard_trial_decisions SET consumed_at = clock_timestamp()
        WHERE id = ${input.decisionId ?? null}::uuid
          AND school_digest = ${scope.schoolDigest}
          AND mailbox_digest = ${scope.row.mailbox_digest}
          AND consumed_at IS NULL RETURNING id`);
      if (!decision.rows[0])
        throw new Error('SIGNUP_SECOND_TRIAL_DECISION_REQUIRED');
    }
    const policy = await readSignupPolicy(sql, scope.row.policy_version);
    const { rows } = await sql.query<SignupTrialClaim>(Prisma.sql`
      INSERT INTO public.signup_safeguard_trial_claims
      (id, registration_id, tenant_id, school_id, school_digest, mailbox_digest,
        policy_version, sms_allowance, decision_id)
      VALUES (${input.id}::uuid, ${input.registrationId}::uuid,
        ${scope.row.tenant_id}::uuid, ${scope.row.school_id}::uuid,
        ${scope.schoolDigest}, ${scope.row.mailbox_digest}, ${policy.version},
        ${policy.trialSmsAllowance},
        ${previous.rows[0] ? input.decisionId : null}::uuid)
      RETURNING *`);
    await signupAudit(sql, 'signup.trial_reserved', input.registrationId, {
      claimId: input.id,
    });
    return rows[0];
  }

  async spendSms(input: SignupSmsSpend): Promise<boolean> {
    assertSignupPractice(this.runtime);
    return spendSignupSms(this.database, input);
  }

  private async scope(
    sql: SignupSql,
    registrationId: string,
    allowComplete = false,
  ) {
    const row = await liveSignup(sql, registrationId, allowComplete);
    await signupOwner(this.identities, row);
    if (!row.subject_id || !row.tenant_id || !row.school_id) {
      throw new Error('SIGNUP_TRIAL_SCHOOL_REQUIRED');
    }
    const binding = await this.identities.schoolBinding(registrationId);
    if (
      !binding.schoolIdentity.trim() ||
      binding.tenantId !== row.tenant_id ||
      binding.schoolId !== row.school_id
    ) {
      throw new Error('SIGNUP_SCHOOL_BINDING_CONFLICT');
    }
    return {
      row,
      schoolDigest: this.identities.digest('school', binding.schoolIdentity),
    };
  }
}
