import { Prisma } from '@prisma/client';
import type { TrialAccount } from './trial-lifecycle-state.helper';
import type {
  TrialScope,
  TrialSql,
  VerifiedSchoolPayment,
} from './trial-lifecycle.port';
import { readTrialOffer, trialAudit } from './trial-lifecycle-sql.helper';

interface PriorReceipt {
  effect_id: string;
  quote_id: string;
  provider: string;
  merchant_account_id: string;
  payment_ref: string;
}

const isSameReceipt = (row: PriorReceipt, payment: VerifiedSchoolPayment) =>
  row.effect_id === payment.effectId.toLowerCase() &&
  row.quote_id === payment.quoteId.toLowerCase() &&
  row.provider === payment.provider &&
  row.merchant_account_id === payment.merchantRef &&
  row.payment_ref === payment.paymentRef;

/** Provider identity and quote replay protection are durable, not cache invalidation. */
export async function applyVerifiedTrialPayment(
  db: TrialSql,
  scope: TrialScope,
  account: TrialAccount,
  payment: VerifiedSchoolPayment,
  now: Date,
): Promise<'applied' | 'replayed'> {
  if (
    payment.tenantId !== scope.tenantId ||
    payment.schoolId !== scope.schoolId ||
    !payment.merchantRef ||
    !payment.provider ||
    !payment.paymentRef ||
    !Number.isSafeInteger(payment.periodDurationMs) ||
    payment.periodDurationMs <= 0
  )
    throw new Error('TRIAL_PAYMENT_MISMATCH');
  const prior = await db.query<PriorReceipt>(Prisma.sql`
    SELECT effect_id, quote_id, provider, merchant_account_id, payment_ref FROM public.school_trial_payments WHERE tenant_id = ${scope.tenantId}::uuid AND school_id = ${scope.schoolId}::uuid
    AND (effect_id = ${payment.effectId}::uuid OR quote_id = ${payment.quoteId}::uuid OR (provider = ${payment.provider} AND merchant_account_id = ${payment.merchantRef} AND payment_ref = ${payment.paymentRef}))`);
  // Only the same payment again is a replay. Money that shares one key with a
  // receipt is another payment and must not vanish (INV-MONEY-072).
  if (prior.length) {
    if (prior.length === 1 && isSameReceipt(prior[0], payment))
      return 'replayed';
    throw new Error('TRIAL_PAYMENT_RECONCILIATION_REQUIRED');
  }
  const offer = await readTrialOffer(
    db,
    scope,
    payment.offerId,
    payment.offerVersion,
  );
  if (
    offer.amount === null ||
    !new Prisma.Decimal(offer.amount).equals(payment.amount) ||
    !new Prisma.Decimal(payment.amount).greaterThan(0) ||
    offer.currency !== payment.currency
  )
    throw new Error('TRIAL_PAYMENT_MISMATCH');
  if (['suspended', 'cancelled'].includes(account.subscriptionStatus ?? ''))
    throw new Error('TRIAL_PAYMENT_RECONCILIATION_REQUIRED');
  const startsAt = new Date(
    Math.max(
      now.getTime(),
      account.endsAt.getTime(),
      account.paidEndsAt?.getTime() ?? 0,
    ),
  );
  const endsAt = new Date(startsAt.getTime() + payment.periodDurationMs);
  if (!Number.isFinite(endsAt.getTime()))
    throw new Error('TRIAL_PAYMENT_MISMATCH');
  // Any held key stores nothing, so nothing after this may run.
  const claimed =
    await db.query(Prisma.sql`INSERT INTO public.school_trial_payments
    (tenant_id, school_id, effect_id, quote_id, provider, merchant_account_id, payment_ref, offer_id, offer_version, amount, currency, starts_at, ends_at)
    VALUES (${scope.tenantId}::uuid, ${scope.schoolId}::uuid, ${payment.effectId}::uuid, ${payment.quoteId}::uuid, ${payment.provider}, ${payment.merchantRef}, ${payment.paymentRef}, ${payment.offerId}::uuid, ${payment.offerVersion}, ${payment.amount}::numeric, ${payment.currency}, ${startsAt}, ${endsAt})
    ON CONFLICT DO NOTHING RETURNING effect_id`);
  if (!claimed.length) throw new Error('TRIAL_PAYMENT_CLAIMED');
  // Keep the current paid start when extending: no temporary loss of the current period.
  const currentStart =
    account.paidStartsAt && account.paidEndsAt && account.paidEndsAt > now
      ? account.paidStartsAt
      : startsAt;
  await db.query(Prisma.sql`INSERT INTO public.tenant_subscription (tenant_id, status, current_period_start, current_period_end, trial_ends_at)
    VALUES (${scope.tenantId}::uuid, 'active', ${currentStart}, ${endsAt}, ${account.endsAt})
    ON CONFLICT (tenant_id) DO UPDATE SET status = 'active', current_period_start = EXCLUDED.current_period_start,
      current_period_end = EXCLUDED.current_period_end, trial_ends_at = EXCLUDED.trial_ends_at, version = tenant_subscription.version + 1, updated_at = ${now}`);
  await db.query(
    Prisma.sql`UPDATE public.tenants SET subscription_status = 'active' WHERE id = ${scope.tenantId}::uuid`,
  );
  await trialAudit(db, scope, 'SAAS_TRIAL_PAYMENT_VERIFIED', account.trialId, {
    effect_id: payment.effectId,
    quote_id: payment.quoteId,
    starts_at: startsAt.toISOString(),
    ends_at: endsAt.toISOString(),
  });
  return 'applied';
}
