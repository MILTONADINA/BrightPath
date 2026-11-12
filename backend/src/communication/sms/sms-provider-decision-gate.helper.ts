import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { ProviderOperationRequest } from '../../common/graph-provider-custody-policy-helper';
import { ProviderDecisionsService } from '../../integrations/provider-decisions.service';
import type { SmsDispatchContext } from './sms-dispatch-governance.helper';

/**
 * Feature 73 FR-017 / FR-014: SMS provider-decision gate.
 *
 * Every SMS that would reach a real provider client is admitted only by a
 * current, exact provider decision (tenant, provider, catalogue operation,
 * purpose, account, live/sandbox). Expired pricing, an unadmitted purpose or
 * any other evidence loss refuses THIS dispatch with a DomainException
 * (PROVIDER.OPERATION.NOT_ADMITTED 403 / PROVIDER.EVIDENCE.STALE 409) before
 * quota is reserved or the provider is called. Email has its own admitted
 * contract and never passes through this gate (FR-017: email stays usable).
 *
 * Deny by default: no tenant, no dispatch context, no account binding, no
 * decision service or no matching decision row all refuse the dispatch.
 */

/** The only SMS provider client wired today (official Africa's Talking SDK). */
export const SMS_PROVIDER = 'africastalking';
/**
 * Product version the sender actually calls (Africa's Talking messaging REST
 * `version1`). OPEN QUESTION (FR-013/FR-017): neither the spec nor BLUEPRINT.md
 * names the canonical product-version string for SMS decisions; a decision row
 * admits this dispatch only if it binds exactly this value.
 */
export const SMS_PRODUCT_VERSION = 'messaging-version1';
/** Catalogue operations (vocabulary from the feature-73 policy fixtures). */
export const SMS_DISPATCH_OPERATION = 'communication.sms.dispatch';
export const SMS_OTP_OPERATION = 'auth.factor.sms_otp';

/** Africa's Talking routes the reserved `sandbox` username to its sandbox. */
const AT_SANDBOX_USERNAME = 'sandbox';

const logger = new Logger('SmsProviderDecisionGate');

/** Identity-free refusal before any provider call (INV-SEC-005). */
export function refuseSms(reason: string): never {
  logger.warn(`sms.provider.refused reason=${reason}`);
  throw new DomainException(
    ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
    'This provider operation is not admitted',
    { reason },
  );
}

/** OTP is an auth factor; every other producer dispatches a message. */
export function smsOperationFor(ctx: SmsDispatchContext): string {
  return ctx.actorKind === 'otp' ? SMS_OTP_OPERATION : SMS_DISPATCH_OPERATION;
}

/**
 * Server-derived purpose class `<actorKind>.<audience>` from the trusted
 * dispatch context (never client input). OPEN QUESTION (FR-017): a business
 * purpose vocabulary (e.g. fee_reminder) is not carried to the provider
 * boundary and is not defined by the spec or BLUEPRINT.md; until it is, a
 * decision admits a purpose only by naming this exact class.
 */
export function smsPurposeFor(ctx: SmsDispatchContext): string {
  return `${ctx.actorKind}.${ctx.audience}`;
}

export function smsEnvironment(accountRef: string): 'sandbox' | 'live' {
  return accountRef === AT_SANDBOX_USERNAME ? 'sandbox' : 'live';
}

/** The exact operation an SMS dispatch asks a decision to admit. */
export function buildSmsProviderRequest(
  country: string,
  accountRef: string,
  ctx: SmsDispatchContext,
): ProviderOperationRequest {
  return {
    catalogue_operation_id: smsOperationFor(ctx),
    provider: SMS_PROVIDER,
    product_version: SMS_PRODUCT_VERSION,
    country,
    // SMS price/currency is pricing evidence, not a request binding.
    currency: null,
    account_ref: accountRef,
    // OPEN QUESTION (FR-020): no signing-key reference is defined for SMS.
    signing_key_ref: null,
    environment: smsEnvironment(accountRef),
    purpose: smsPurposeFor(ctx),
  };
}

@Injectable()
export class SmsProviderGate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly decisions: ProviderDecisionsService,
  ) {}

  /** Tenant-level fact; the tenant id is server-derived (JWT / queue job). */
  private async tenantCountry(tenantId: string): Promise<string | null> {
    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { country_code: true },
    });
    const code = tenant?.country_code?.trim().toUpperCase() ?? '';
    return /^[A-Z]{2}$/.test(code) ? code : null;
  }

  /** Returns the admitting decision id or throws a DomainException. */
  async admit(
    tenantId: string | undefined,
    ctx: SmsDispatchContext | undefined,
    accountRef: string | undefined = process.env.AFRICASTALKING_USERNAME,
  ): Promise<string> {
    if (!tenantId) refuseSms('tenant_missing');
    if (!ctx || ctx.channel !== 'sms') refuseSms('dispatch_context_missing');
    const account = accountRef?.trim();
    if (!account) refuseSms('account_binding_missing');
    const country = await this.tenantCountry(tenantId);
    if (!country) refuseSms('country_missing');
    return this.decisions.assertAdmitted(
      tenantId,
      buildSmsProviderRequest(country, account, ctx),
    );
  }
}

/**
 * Call site for SmsSenderService. No provider client means no provider effect
 * (development simulation or the existing SMS_NOT_CONFIGURED refusal), so
 * there is nothing to admit. With a client, a missing gate denies.
 */
export async function admitSms(
  gate: SmsProviderGate | undefined,
  client: unknown,
  tenantId: string | undefined,
  ctx: SmsDispatchContext | undefined,
): Promise<string | null> {
  if (!client) return null;
  if (!gate) refuseSms('gate_unavailable');
  return gate.admit(tenantId, ctx);
}
