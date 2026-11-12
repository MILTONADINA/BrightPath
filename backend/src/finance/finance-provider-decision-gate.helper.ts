import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type {
  ProviderEnvironment,
  ProviderOperationRequest,
} from '../common/graph-provider-custody-policy-helper';
import { ProviderDecisionsService } from '../integrations/provider-decisions.service';

/**
 * Feature 73 FR-014 / FR-016 / FR-018 / US-73.6: payment provider-decision
 * gate.
 *
 * A gateway initiation, charge or refund is a NEW provider effect and is
 * admitted only by a current decision for the EXACT provider, catalogue
 * operation (collect / refund / payout), country, currency, merchant/account
 * and live/sandbox environment. A brand never substitutes for operation proof:
 * an M-Pesa KES sandbox decision never admits MTN MoMo, another currency, a
 * refund or a live call (FR-018).
 *
 * Only new-effect initiation calls this gate. Status reads, duplicate-pending
 * short-circuits, provider status re-reads of an already created intent and
 * webhook settlement stay ungated, so the least-privileged reconciliation and
 * containment path for an already initiated payment remains available
 * (FR-014, US-73.6).
 *
 * Deny by default: no gate, no tenant country, an unknown currency, or a rail
 * whose merchant/account or environment binding is not defined refuses the
 * effect before any reservation, ledger row or provider call.
 */

export type PaymentProviderRail = 'mpesa' | 'mtn' | 'airtel' | 'stripe';
export type PaymentProviderOperation = 'collect' | 'refund' | 'payout';

/** Exact provider identities (vocabulary of the feature-73 policy fixtures). */
export const PAYMENT_RAIL_PROVIDER: Record<PaymentProviderRail, string> = {
  mpesa: 'mpesa',
  mtn: 'mtn_momo',
  airtel: 'airtel_money',
  stripe: 'stripe',
};

const RAIL_FAMILY: Record<PaymentProviderRail, 'mobile_money' | 'card'> = {
  mpesa: 'mobile_money',
  mtn: 'mobile_money',
  airtel: 'mobile_money',
  stripe: 'card',
};

const OPERATION_PREFIX: Record<PaymentProviderOperation, string> = {
  collect: 'finance.collection',
  refund: 'finance.refund',
  payout: 'finance.payout',
};

/** e.g. finance.collection.mobile_money, finance.refund.card. */
export function paymentCatalogueOperation(
  rail: PaymentProviderRail,
  operation: PaymentProviderOperation,
): string {
  return `${OPERATION_PREFIX[operation]}.${RAIL_FAMILY[rail]}`;
}

/** The Daraja API generation raiseMpesaStkPush calls (`.../v1/...`). */
export const MPESA_PRODUCT_VERSION = 'daraja-v1';

export interface PaymentProviderEffect {
  tenantId: string;
  rail: PaymentProviderRail;
  operation: PaymentProviderOperation;
  /** Settlement currency of the exact effect (ISO 4217). */
  currency: string | null | undefined;
  /** Server-side decrypted gateway config (never echoed). */
  config: Record<string, unknown> | null | undefined;
  /** True only when continuing an already initiated effect (US-73.6). */
  reconciliationOfStartedEffect?: boolean;
}

export interface PaymentProviderBinding {
  account_ref: string;
  environment: ProviderEnvironment;
  product_version: string;
}

function nonEmpty(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

/**
 * The merchant/account, environment and product version a rail's effect
 * binds, or null when that binding is not defined (=> denied).
 */
export function paymentProviderBinding(
  rail: PaymentProviderRail,
  config: Record<string, unknown> | null | undefined,
): PaymentProviderBinding | null {
  if (!config) return null;
  if (rail === 'mpesa') {
    // The Daraja business short code IS the merchant account the STK push
    // credits; is_sandbox selects the sandbox or live Daraja base URL.
    const account = nonEmpty(config.business_shortcode);
    if (!account || typeof config.is_sandbox !== 'boolean') return null;
    return {
      account_ref: account,
      environment: config.is_sandbox ? 'sandbox' : 'live',
      product_version: MPESA_PRODUCT_VERSION,
    };
  }
  // OPEN QUESTION (FR-018): the MTN/Airtel MoMo gateway config carries only
  // api_key / subscription_key / collection_url / currency. Neither the spec
  // nor BLUEPRINT.md defines which field is the merchant/account identity or
  // how sandbox vs live is declared, so MoMo effects stay denied.
  // OPEN QUESTION (FR-018): the Stripe gateway config has no connected
  // account id (acct_...) and no product/API version binding, so Stripe
  // charges and refunds stay denied.
  return null;
}

function currencyCode(value: unknown): string | null {
  const code = typeof value === 'string' ? value.trim().toUpperCase() : '';
  return /^[A-Z]{3}$/.test(code) ? code : null;
}

/** The exact request one payment effect asks a decision to admit. */
export function buildPaymentProviderRequest(
  effect: PaymentProviderEffect,
  binding: PaymentProviderBinding,
  country: string,
  currency: string,
): ProviderOperationRequest {
  return {
    catalogue_operation_id: paymentCatalogueOperation(
      effect.rail,
      effect.operation,
    ),
    provider: PAYMENT_RAIL_PROVIDER[effect.rail],
    product_version: binding.product_version,
    country,
    currency,
    account_ref: binding.account_ref,
    // OPEN QUESTION (FR-020): no signing-key reference format is defined for
    // payment rails; a decision admits only with signing_key_ref NULL.
    signing_key_ref: null,
    environment: binding.environment,
    reconciliation_of_started_effect:
      effect.reconciliationOfStartedEffect === true,
  };
}

const logger = new Logger('FinanceProviderDecisionGate');

/** Identity-free refusal before any provider effect (INV-SEC-005). */
export function refusePaymentEffect(reason: string): never {
  logger.warn(`finance.provider.refused reason=${reason}`);
  throw new DomainException(
    ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
    'This provider operation is not admitted',
    { reason },
  );
}

@Injectable()
export class FinanceProviderGate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly decisions: ProviderDecisionsService,
  ) {}

  /** Tenant-level fact; the tenant id is server-derived, never client input. */
  private async tenantCountry(tenantId: string): Promise<string | null> {
    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { country_code: true },
    });
    const code = tenant?.country_code?.trim().toUpperCase() ?? '';
    return /^[A-Z]{2}$/.test(code) ? code : null;
  }

  /** Returns the admitting decision id or throws a DomainException. */
  async admit(effect: PaymentProviderEffect): Promise<string> {
    const binding = paymentProviderBinding(effect.rail, effect.config);
    if (!binding) refusePaymentEffect('account_binding_undefined');
    const currency = currencyCode(effect.currency);
    if (!currency) refusePaymentEffect('currency_missing');
    const country = await this.tenantCountry(effect.tenantId);
    if (!country) refusePaymentEffect('country_missing');
    return this.decisions.assertAdmitted(
      effect.tenantId,
      buildPaymentProviderRequest(effect, binding, country, currency),
    );
  }
}

/** Call site for the finance services; a missing gate denies. */
export async function admitPaymentEffect(
  gate: FinanceProviderGate | undefined,
  effect: PaymentProviderEffect,
): Promise<string> {
  if (!gate) refusePaymentEffect('gate_unavailable');
  return gate.admit(effect);
}

/** Positional form for a new collection (initiate / charge) effect. */
export async function admitCollect(
  gate: FinanceProviderGate | undefined,
  tenantId: string,
  rail: PaymentProviderRail,
  currency: string | null | undefined,
  config: Record<string, unknown> | null | undefined,
): Promise<string> {
  return admitPaymentEffect(gate, {
    tenantId,
    rail,
    operation: 'collect',
    currency,
    config,
  });
}
