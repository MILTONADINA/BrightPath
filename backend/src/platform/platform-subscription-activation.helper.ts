import { DomainException, ErrorCode } from '../common/errors';
import { unapprovedActivationError } from '../entitlements/self-service-subscription.helper';
import { PrismaService } from '../prisma/prisma.service';
import { buildReactivationUpdateData } from './subscription-period.util';

/// feature-36 FR-006, FR-007, FR-011, FR-012, O-36-1 (BP-SAAS-ACTIVATE-001,
/// BP-SAAS-TRIAL-001). The operator route may ACTIVATE a subscription only from
/// approved terms. A request body, invoice or plan text never activates by
/// itself. Trials are refused outright: no approved trial terms exist.

export interface SubscriptionActivationInput {
  plan_id: string;
  status?: string;
  zero_cost_agreement_id?: string;
  offer_id?: string;
}

export interface SubscriptionActivationBasis {
  planId: string;
  agreementId: string;
  periodEnd: Date;
}

/**
 * Returns the activation basis when `status` is an activation, `null` when the
 * request is a non-activation lifecycle status (left to its own operation), and
 * throws a typed refusal when activation lacks approved terms.
 */
export async function resolveSubscriptionActivation(
  prisma: PrismaService,
  tenantId: string,
  input: SubscriptionActivationInput,
  now: Date,
): Promise<SubscriptionActivationBasis | null> {
  const status = input.status ?? 'active';
  if (status === 'trial' || status === 'trialing') {
    throw unapprovedActivationError();
  }
  if (status !== 'active') {
    return null;
  }
  if (input.zero_cost_agreement_id) {
    return resolveZeroCostAgreement(prisma, tenantId, input, now);
  }
  if (input.offer_id) {
    // An approved offer needs a conclusive collection outcome, and no such
    // outcome model exists yet, so the offer path is refused, not inferred.
    throw new DomainException(
      ErrorCode.SUBSCRIPTION_ACTIVATION_EVIDENCE_REQUIRED,
      'Activation needs a conclusive collection outcome for the approved offer.',
    );
  }
  throw unapprovedActivationError();
}

async function resolveZeroCostAgreement(
  prisma: PrismaService,
  tenantId: string,
  input: SubscriptionActivationInput,
  now: Date,
): Promise<SubscriptionActivationBasis> {
  // Tenant-scoped lookup: a foreign or unknown agreement is indistinguishable
  // from an absent one (no cross-tenant existence oracle).
  const agreement = await prisma.controlled_release_agreements.findFirst({
    where: { id: input.zero_cost_agreement_id, tenant_id: tenantId },
  });
  if (
    !agreement ||
    agreement.plan_id !== input.plan_id ||
    !agreement.zero_cost ||
    agreement.valid_from > now ||
    agreement.valid_to <= now
  ) {
    throw unapprovedActivationError();
  }
  // "No implicit free plan": the agreement must name a plan that is actually
  // zero-cost in the catalogue, and only an active plan can be activated.
  const plan = await prisma.plan_catalog.findUnique({
    where: { id: input.plan_id },
  });
  if (!plan || plan.is_active === false || plan.monthly_price_cents !== 0) {
    throw unapprovedActivationError();
  }
  return {
    planId: plan.id,
    agreementId: agreement.id,
    periodEnd: agreement.valid_to,
  };
}

/**
 * Terms row written in the same transaction as the activation. Idempotent under
 * replay: the (tenant_id, agreement_id) unique key makes a repeated activation
 * reuse the existing row.
 */
export function buildSubscriptionTermsUpsert(
  prisma: PrismaService,
  tenantId: string,
  basis: SubscriptionActivationBasis,
  now: Date,
) {
  return prisma.tenant_subscription_terms.upsert({
    where: {
      tenant_id_agreement_id: {
        tenant_id: tenantId,
        agreement_id: basis.agreementId,
      },
    },
    create: {
      tenant_id: tenantId,
      plan_id: basis.planId,
      basis: 'zero_cost_agreement',
      agreement_id: basis.agreementId,
      state: 'active',
      period_end: basis.periodEnd,
      created_at: now,
    },
    update: {},
  });
}

/**
 * The writes for one subscription upsert. An activation writes the subscription
 * and its terms row (batched into one transaction by the caller). A
 * non-activation lifecycle status keeps its existing write: an update that
 * reuses the period only while it is still valid, or a create.
 */
export function buildTenantSubscriptionWrites(
  prisma: PrismaService,
  tenantId: string,
  input: SubscriptionActivationInput,
  existing: { current_period_end: Date | null } | null,
  activation: SubscriptionActivationBasis | null,
  now: Date,
) {
  const status = input.status || 'active';
  if (activation) {
    const subscriptionWrite = prisma.tenant_subscription.upsert({
      where: { tenant_id: tenantId },
      create: {
        tenant_id: tenantId,
        plan_id: activation.planId,
        status,
        current_period_start: now,
        current_period_end: activation.periodEnd,
        trial_ends_at: null,
      },
      update: {
        plan_id: activation.planId,
        status,
        trial_ends_at: null,
        current_period_start: now,
        current_period_end: activation.periodEnd,
        updated_at: now,
      },
    });
    return [
      subscriptionWrite,
      buildSubscriptionTermsUpsert(prisma, tenantId, activation, now),
    ];
  }
  const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const subscriptionWrite = existing
    ? prisma.tenant_subscription.update({
        where: { tenant_id: tenantId },
        data: buildReactivationUpdateData(
          input.plan_id,
          status,
          null,
          now,
          periodEnd,
          existing.current_period_end,
        ),
      })
    : prisma.tenant_subscription.create({
        data: {
          tenant_id: tenantId,
          plan_id: input.plan_id,
          status,
          current_period_start: now,
          current_period_end: periodEnd,
          trial_ends_at: null,
        },
      });
  return [subscriptionWrite];
}
