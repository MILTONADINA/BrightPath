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
      await sql.query(
        `INSERT INTO public.signup_safeguard_trial_decisions
         (id, school_digest, mailbox_digest, actor_id, reason) VALUES ($1,$2,$3,$4,$5)`,
        [
          input.id,
          scope.schoolDigest,
          scope.row.mailbox_digest,
          input.actorId,
          input.reason,
        ],
      );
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
    await sql.query('SELECT pg_advisory_xact_lock(22133003)::text');
    const replay = await sql.query<SignupTrialClaim>(
      'SELECT * FROM public.signup_safeguard_trial_claims WHERE id = $1',
      [input.id],
    );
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
    const previous = await sql.query<{ id: string }>(
      `SELECT id FROM public.signup_safeguard_trial_claims
       WHERE school_digest = $1 OR mailbox_digest = $2 LIMIT 1`,
      [scope.schoolDigest, scope.row.mailbox_digest],
    );
    if (previous.rows[0]) {
      const decision = await sql.query<{ id: string }>(
        `UPDATE public.signup_safeguard_trial_decisions SET consumed_at = clock_timestamp()
         WHERE id = $1 AND school_digest = $2 AND mailbox_digest = $3
         AND consumed_at IS NULL RETURNING id`,
        [
          input.decisionId ?? null,
          scope.schoolDigest,
          scope.row.mailbox_digest,
        ],
      );
      if (!decision.rows[0])
        throw new Error('SIGNUP_SECOND_TRIAL_DECISION_REQUIRED');
    }
    const policy = await readSignupPolicy(sql, scope.row.policy_version);
    const { rows } = await sql.query<SignupTrialClaim>(
      `INSERT INTO public.signup_safeguard_trial_claims
       (id, registration_id, tenant_id, school_id, school_digest, mailbox_digest,
        policy_version, sms_allowance, decision_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [
        input.id,
        input.registrationId,
        scope.row.tenant_id,
        scope.row.school_id,
        scope.schoolDigest,
        scope.row.mailbox_digest,
        policy.version,
        policy.trialSmsAllowance,
        previous.rows[0] ? input.decisionId : null,
      ],
    );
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
