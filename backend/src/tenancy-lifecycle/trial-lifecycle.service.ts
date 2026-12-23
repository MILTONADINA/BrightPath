import { Prisma } from '@prisma/client';
import { lifecycleRequestDigest } from './tenancy-lifecycle-intent.helper';
import type {
  TrialClock,
  TrialDatabasePort,
  TrialOpeningPort,
  TrialRuntimePort,
  TrialScope,
  ServerVerifiedSchoolPaymentPort,
} from './trial-lifecycle.port';
import { trialAccessAt, TRIAL_DAY_MS } from './trial-lifecycle-state.helper';
import { requireTrialPolicy } from './trial-policy.helper';
import {
  insertTrialAccount,
  lockTrialSchool,
  readTrialAccount,
  readTrialOffer,
  requireUnopenedSchool,
  trialAudit,
} from './trial-lifecycle-sql.helper';
import { applyVerifiedTrialPayment } from './trial-lifecycle-payment.helper';
import { trialReminders } from './trial-lifecycle-reminders.helper';

/** Dormant candidate. No controller, APP_GUARD or release registration. */
export class TrialLifecycleService {
  constructor(
    private readonly db: TrialDatabasePort,
    private readonly opening: TrialOpeningPort,
    private readonly payments: ServerVerifiedSchoolPaymentPort,
    private readonly runtime: TrialRuntimePort,
    private readonly clock: TrialClock,
  ) {}

  async open(scope: TrialScope) {
    this.runtime.assertPractice();
    const owner = await this.opening.verifiedOwner(scope);
    const policy = await this.opening.policy(scope);
    if (!owner || !owner.emailIdentity || !policy)
      throw new Error('TRIAL_OPENING_UNAVAILABLE');
    requireTrialPolicy(policy);
    const digest = lifecycleRequestDigest('SAAS_TRIAL_OWNER', {
      identity: owner.emailIdentity,
      // One trial per owner email unless an operator recorded another.
      ...(owner.secondTrialDecisionId
        ? { decision: owner.secondTrialDecisionId }
        : {}),
    });
    return this.db.transaction(async (db) => {
      await lockTrialSchool(db, scope);
      const existing = await readTrialAccount(db, scope);
      if (existing) {
        if (
          existing.ownerDigest !== digest ||
          existing.ownerId !== owner.subjectId
        )
          throw new Error('TRIAL_NOT_ELIGIBLE');
        return trialAccessAt(existing, this.clock.now());
      }
      await requireUnopenedSchool(db, scope);
      const now = this.clock.now();
      const offer = await readTrialOffer(
        db,
        scope,
        policy.offerId,
        policy.offerVersion,
        now,
      );
      if (!offer.trialDays || offer.trialDays < 1)
        throw new Error('TRIAL_OFFER_UNAVAILABLE');
      await insertTrialAccount(
        db,
        scope,
        { subjectId: owner.subjectId, digest },
        policy,
        now,
        new Date(now.getTime() + offer.trialDays * TRIAL_DAY_MS),
      );
      const account = await readTrialAccount(db, scope);
      if (!account) throw new Error('TRIAL_OPENING_UNAVAILABLE');
      await trialAudit(db, scope, 'SAAS_TRIAL_START', account.trialId, {
        operation: 'BP-SAAS-TRIAL-001',
        policy_version: policy.version,
      });
      return trialAccessAt(account, now);
    });
  }
  async read(scope: TrialScope) {
    this.runtime.assertPractice();
    return this.db.transaction(async (db) => {
      await lockTrialSchool(db, scope);
      const account = await readTrialAccount(db, scope);
      if (!account) throw new Error('TRIAL_SCOPE_UNAVAILABLE');
      const now = this.clock.now();
      return {
        access: trialAccessAt(account, now),
        reminders: await trialReminders(db, account, now),
      };
    });
  }
  async payment(scope: TrialScope, paymentRef: string) {
    this.runtime.assertPractice();
    const payment = await this.payments.verify(scope, paymentRef);
    if (!payment) throw new Error('TRIAL_PAYMENT_UNVERIFIED');
    if (payment.paymentRef !== paymentRef)
      throw new Error('TRIAL_PAYMENT_MISMATCH');
    return this.db.transaction(async (db) => {
      await lockTrialSchool(db, scope);
      const account = await readTrialAccount(db, scope);
      if (!account) throw new Error('TRIAL_SCOPE_UNAVAILABLE');
      return applyVerifiedTrialPayment(
        db,
        scope,
        account,
        payment,
        this.clock.now(),
      );
    });
  }
  async reserveTrialSms(scope: TrialScope, units: number): Promise<void> {
    this.runtime.assertPractice();
    if (!Number.isSafeInteger(units) || units <= 0)
      throw new Error('TRIAL_SMS_UNAVAILABLE');
    await this.db.transaction(async (db) => {
      await lockTrialSchool(db, scope);
      const account = await readTrialAccount(db, scope);
      if (
        !account ||
        trialAccessAt(account, this.clock.now()).mode !== 'trial' ||
        units > account.policy.smsAllowance - account.smsUsed
      )
        throw new Error('TRIAL_SMS_UNAVAILABLE');
      await db.query(
        Prisma.sql`UPDATE public.school_trial_lifecycle SET sms_used = sms_used + ${units} WHERE tenant_id = ${scope.tenantId}::uuid AND school_id = ${scope.schoolId}::uuid`,
      );
    });
  }
}
