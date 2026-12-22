import { ServiceUnavailableException } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type { TrialScope } from '../tenancy-lifecycle/trial-lifecycle.port';
import type { SignupTrialOffers } from './signup-trial-opening.helper';

type Connection = Pick<Prisma.TransactionClient, '$queryRaw'>;

/** Owner direction of 2026-12-22 (O46): paid-school grace and in-app points. */
export const SIGNUP_TRIAL_GRACE_DAYS = 14;
export const SIGNUP_TRIAL_REMINDER_DAYS: readonly number[] = [7, 3, 1];
const MAX_OFFER_TRIAL_DAYS = 366;

export function trialOfferUnavailable(): ServiceUnavailableException {
  return new ServiceUnavailableException({
    code: 'SCHOOL_TRIAL_OFFER_UNAVAILABLE',
    message: 'SCHOOL_TRIAL_OFFER_UNAVAILABLE',
  });
}

interface PublishedTerms {
  terms_id: string;
  version: number;
  length_days: number;
  sms_allowance: number;
  effective_at: Date;
  publication_id: string;
  recorded_at: Date;
  price_list_id: string;
  region_map_id: string;
}

/** INV-AUTHZ-554: effective trial terms, price list and country mapping, or nothing. */
export async function readPublishedTrialTerms(
  connection: Connection,
  country: string,
): Promise<PublishedTerms | null> {
  const rows = await connection.$queryRaw<PublishedTerms[]>`
    SELECT t.id::text AS terms_id, t.version,
      (t.payload->>'length_days')::int AS length_days,
      (t.payload->>'sms_allowance')::int AS sms_allowance,
      t.effective_at, p.id::text AS publication_id, p.recorded_at,
      l.id::text AS price_list_id, m.id::text AS region_map_id
    FROM public.platform_trial_term_versions t
    JOIN public.platform_pricing_publications p ON p.kind = 'trial_terms' AND p.version_id = t.id
    CROSS JOIN (SELECT id, payload FROM public.platform_price_list_versions
      WHERE effective_at <= transaction_timestamp() ORDER BY effective_at DESC LIMIT 1) l
    CROSS JOIN (SELECT id, payload FROM public.platform_region_map_versions
      WHERE effective_at <= transaction_timestamp() ORDER BY effective_at DESC LIMIT 1) m
    WHERE t.effective_at <= transaction_timestamp()
      AND l.payload ? (m.payload->>${country})
    ORDER BY t.effective_at DESC LIMIT 1`;
  const terms = rows[0];
  return terms && terms.length_days <= MAX_OFFER_TRIAL_DAYS ? terms : null;
}

/**
 * The offer is written on the school-creation connection. Author = effective
 * sign-up policy version; approver = the terms version's publication record.
 * No person approves per school, and author and approver come from two tables.
 */
export const publishedSignupTrialOffers: SignupTrialOffers =
  (connection) => async (scope: TrialScope) => {
    const tenants = await connection.$queryRaw<
      Array<{ country_code: string; currency: string }>
    >`SELECT t.country_code, t.currency FROM public.tenants t
      JOIN public.schools s ON s.tenant_id = t.id
      WHERE t.id = ${scope.tenantId}::uuid AND s.id = ${scope.schoolId}::uuid`;
    const tenant = tenants[0];
    if (!tenant) throw trialOfferUnavailable();
    const terms = await readPublishedTrialTerms(
      connection,
      tenant.country_code,
    );
    if (!terms) throw trialOfferUnavailable();
    const termsRef = `trial-terms:${terms.terms_id};price-list:${terms.price_list_id}`;
    const intent = `signup-trial:${scope.schoolId}`;
    const digest = createHash('sha256')
      .update(JSON.stringify([scope.tenantId, scope.schoolId, termsRef]))
      .digest('hex');
    const offers = await connection.$queryRaw<Array<{ id: string }>>`
      INSERT INTO public.commercial_offers
        (id, offer_key, version, plan_code, tenant_id, country_code, currency, price_amount,
         billing_period, tax_code, tax_rate, entitlements, trial_days, trial_conversion,
         terms_ref, state, authored_by, approved_by, approved_at, valid_from, valid_to,
         intent_id, request_digest)
      SELECT ${randomUUID()}::uuid, ${`signup-trial-${scope.tenantId}`}, 1, 'signup-trial',
        ${scope.tenantId}::uuid, ${tenant.country_code}, ${tenant.currency}, NULL,
        'agreement', 'UNSPECIFIED', 0, '{}'::jsonb, ${terms.length_days}::int, 'none',
        ${termsRef}, 'approved', a.id, ${terms.publication_id}::uuid, ${terms.recorded_at}::timestamptz,
        ${terms.effective_at}::timestamptz,
        transaction_timestamp() + make_interval(days => ${terms.length_days}::int),
        ${intent}, ${digest}
      FROM (SELECT id FROM public.school_signup_policy_versions
        WHERE effective_from <= transaction_timestamp()
        ORDER BY effective_from DESC, version DESC LIMIT 1) a
      RETURNING id::text AS id`;
    if (offers.length !== 1) throw trialOfferUnavailable();
    return {
      version: `trial-terms-v${terms.version}:${terms.terms_id}`,
      offerId: offers[0].id,
      offerVersion: 1,
      graceDays: SIGNUP_TRIAL_GRACE_DAYS,
      smsAllowance: terms.sms_allowance,
      trialReminderDays: [...SIGNUP_TRIAL_REMINDER_DAYS],
      renewalReminderDays: [],
    };
  };
