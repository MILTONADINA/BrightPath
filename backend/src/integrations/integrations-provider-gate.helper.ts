import { Logger } from '@nestjs/common';
import { createHash } from 'crypto';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  RELEASE_AUTHORITY_ENFORCED,
  type ProviderBindingChange,
  type ProviderEnvironment,
  type ProviderOperationRequest,
  type ProviderOperationStatus,
} from '../common/graph-provider-custody-policy-helper';
import {
  MPESA_PRODUCT_VERSION,
  PAYMENT_RAIL_PROVIDER,
  paymentCatalogueOperation,
  type PaymentProviderRail,
} from '../finance/finance-provider-decision-gate.helper';
import {
  SMS_DISPATCH_OPERATION,
  SMS_PRODUCT_VERSION,
  SMS_PROVIDER,
  smsEnvironment,
} from '../communication/sms/sms-provider-decision-gate.helper';
import type { ProviderDecisionsService } from './provider-decisions.service';
import { tenantCountry } from './provider-custody.helper';

/**
 * Feature 73 FR-016..FR-018, FR-020, FR-021: provider-decision gate for the
 * legacy integrations surface (credential save and connection test).
 *
 * - A connection test is a provider invocation: it is admitted only by a
 *   current decision for the EXACT provider, catalogue operation, country,
 *   currency, account, product version and environment (FR-016). A sandbox
 *   merchant, wrong product version, mismatched currency or expired callback
 *   contract denies THAT provider only; other providers are evaluated on
 *   their own decisions.
 * - A connection-test PASS, an installed SDK or a secret placeholder never
 *   yields production ENABLED (FR-021). ADR-007 is Proposed, so a live
 *   request is denied by the policy helper (release_authority_absent).
 * - Saving credentials holds custody only; it never edits catalogue rows. A
 *   change of account, currency, signing key or API version invalidates the
 *   tenant's differing decisions (FR-020) and the dependent operations are
 *   re-evaluated against the NEW binding, so M-Pesa sandbox success never
 *   admits MTN MoMo, another currency, a wrong merchant or a refund without
 *   refund authority (FR-018).
 *
 * Deny by default: no decision service, no tenant country, an undefined
 * account binding, a missing currency or an unknown provider all refuse.
 */

const logger = new Logger('IntegrationsProviderGate');

export interface IntegrationGateDeps {
  prisma?: PrismaService;
  decisions?: ProviderDecisionsService;
}

/** Integration `type` (or mpesa provider alias) -> payment rail. */
const PAYMENT_TYPE_RAIL: Record<string, PaymentProviderRail> = {
  mpesa: 'mpesa',
  mtn: 'mtn',
  mtn_momo: 'mtn',
  airtel: 'airtel',
  airtel_money: 'airtel',
  stripe: 'stripe',
};

/** The official SMS integration path (Africa's Talking SDK/REST) only. */
const SMS_PROVIDER_ALIASES = new Set(['africastalking', 'africas_talking']);

/**
 * OPEN QUESTION (FR-017): neither the spec nor BLUEPRINT.md names the purpose
 * class of an administrator connection test. A decision admits an SMS
 * connection test only by naming this exact purpose class.
 */
export const SMS_CONNECTION_TEST_PURPOSE = 'connection_test.admin';

export function refuseIntegration(reason: string): never {
  // Reason class only; no protected identifiers (INV-SEC-005).
  logger.warn(`integration.provider.refused reason=${reason}`);
  throw new DomainException(
    ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
    'This provider operation is not admitted',
    { reason },
  );
}

export function paymentRailFor(
  type: string,
  provider: string,
): PaymentProviderRail | null {
  return PAYMENT_TYPE_RAIL[type] ?? (provider === 'mpesa' ? 'mpesa' : null);
}

/** Decision provider identity for an integration, or null (ungated, e.g. email). */
export function decisionProviderFor(
  type: string,
  provider: string,
): string | null {
  const rail = paymentRailFor(type, provider);
  if (rail) return PAYMENT_RAIL_PROVIDER[rail];
  return type === 'sms' && SMS_PROVIDER_ALIASES.has(provider)
    ? SMS_PROVIDER
    : null;
}

function str(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function currencyCode(value: unknown): string | null {
  const code = str(value)?.toUpperCase() ?? '';
  return /^[A-Z]{3}$/.test(code) ? code : null;
}

/**
 * The Daraja environment a credential set targets. Mirrors the save path
 * default (sandbox unless production/live is declared), and the connection
 * test calls exactly the base URL this selects.
 */
export function mpesaEnvironment(
  creds: Record<string, unknown>,
): ProviderEnvironment {
  const flag = creds.isSandbox ?? creds.is_sandbox;
  if (typeof flag === 'boolean') return flag ? 'sandbox' : 'live';
  const env = str(creds.environment)?.toLowerCase();
  return env === 'production' || env === 'live' ? 'live' : 'sandbox';
}

export interface IntegrationBinding {
  provider: string;
  account_ref: string;
  environment: ProviderEnvironment;
  product_version: string;
  /** undefined = this integration declares no currency (not compared). */
  currency: string | null | undefined;
  signing_key_ref: string | null;
}

/**
 * The exact binding a credential set declares, or null when it is not
 * defined. MTN/Airtel MoMo and Stripe stay null for the same reason as the
 * finance gate (OPEN QUESTION FR-018: no merchant/account identity field).
 */
export function integrationBinding(
  type: string,
  provider: string,
  creds: Record<string, unknown> | null | undefined,
): IntegrationBinding | null {
  if (!creds) return null;
  if (paymentRailFor(type, provider) === 'mpesa') {
    const account = str(
      creds.business_shortcode ?? creds.businessShortcode ?? creds.shortcode,
    );
    if (!account) return null;
    return {
      provider: PAYMENT_RAIL_PROVIDER.mpesa,
      account_ref: account,
      environment: mpesaEnvironment(creds),
      product_version: MPESA_PRODUCT_VERSION,
      currency:
        creds.currency === undefined ? undefined : currencyCode(creds.currency),
      // OPEN QUESTION (FR-020): no signing-key reference format is defined.
      signing_key_ref: null,
    };
  }
  if (decisionProviderFor(type, provider) === SMS_PROVIDER) {
    const username = str(creds.username);
    if (!username) return null;
    return {
      provider: SMS_PROVIDER,
      account_ref: username,
      environment: smsEnvironment(username),
      product_version: SMS_PRODUCT_VERSION,
      // SMS price/currency is pricing evidence, not a request binding.
      currency: null,
      signing_key_ref: null,
    };
  }
  return null;
}

/** Signing material per rail (M-Pesa Daraja passkey); digest only, never the secret. */
function signingDigest(
  type: string,
  provider: string,
  creds: Record<string, unknown> | null | undefined,
): string | null {
  if (!creds || paymentRailFor(type, provider) !== 'mpesa') return null;
  const passkey = str(creds.passkey);
  return passkey
    ? `sha256:${createHash('sha256').update(passkey).digest('hex').slice(0, 24)}`
    : null;
}

const PLACEHOLDER =
  /^(?:\*+|•+|x{3,}|<[^>]*>|\$\{[^}]*\}|change[-_ ]?me|placeholder|your[-_ ][\w-]*|todo|dummy|redacted)$/i;
const SECRET_FIELDS = [
  'consumer_key',
  'consumerKey',
  'consumer_secret',
  'consumerSecret',
  'passkey',
  'apiKey',
  'api_key',
  'api_secret',
  'secret_key',
];

/** FR-021: a masked or template secret is a placeholder, never support. */
export function hasSecretPlaceholder(creds: Record<string, unknown>): boolean {
  return SECRET_FIELDS.some(
    (field) =>
      typeof creds[field] === 'string' &&
      PLACEHOLDER.test((creds[field] as string).trim()),
  );
}

/** FR-021: a status this runtime may report; never ENABLED without ADR-007. */
export function productionSafeStatus(
  status: ProviderOperationStatus,
): ProviderOperationStatus {
  return status === 'ENABLED' && !RELEASE_AUTHORITY_ENFORCED
    ? 'LIVE_PENDING_RELEASE'
    : status;
}

function requestFor(
  b: IntegrationBinding,
  operation: string,
  country: string,
  purpose?: string,
): ProviderOperationRequest {
  return {
    catalogue_operation_id: operation,
    provider: b.provider,
    product_version: b.product_version,
    country,
    currency: b.currency ?? null,
    account_ref: b.account_ref,
    signing_key_ref: b.signing_key_ref,
    environment: b.environment,
    purpose,
  };
}

async function countryOrNull(deps: IntegrationGateDeps, tenantId: string) {
  if (!deps.prisma) return null;
  const code = (await tenantCountry(deps.prisma, tenantId)).trim();
  return /^[A-Z]{2}$/i.test(code) ? code.toUpperCase() : null;
}

export interface ConnectionTestAdmission {
  decision_id: string;
  /** Never ENABLED: a connection-test PASS is not release authority. */
  provider_status: ProviderOperationStatus;
  environment: ProviderEnvironment;
}

async function admitRequest(
  decisions: ProviderDecisionsService,
  tenantId: string,
  req: ProviderOperationRequest,
): Promise<ConnectionTestAdmission> {
  const verdict = await decisions.evaluate(tenantId, req);
  if (verdict.kind === 'deny') refuseIntegration(verdict.reason);
  if (verdict.reconciliation_only) refuseIntegration('reconciliation_only');
  return {
    decision_id: verdict.decision_id,
    provider_status:
      req.environment === 'sandbox' ? 'SANDBOX' : 'LIVE_PENDING_RELEASE',
    environment: req.environment,
  };
}

/** FR-016 / FR-021: admit one payment-rail connection test or throw. */
export async function admitPaymentConnectionTest(
  deps: IntegrationGateDeps,
  tenantId: string,
  type: string,
  provider: string,
  creds: Record<string, unknown>,
): Promise<ConnectionTestAdmission> {
  const rail = paymentRailFor(type, provider);
  if (!rail) refuseIntegration('operation_undefined');
  if (!deps.decisions || !deps.prisma) refuseIntegration('gate_unavailable');
  if (hasSecretPlaceholder(creds)) refuseIntegration('secret_placeholder');
  const binding = integrationBinding(type, provider, creds);
  if (!binding) refuseIntegration('account_binding_undefined');
  if (!binding.currency) refuseIntegration('currency_missing');
  const country = await countryOrNull(deps, tenantId);
  if (!country) refuseIntegration('country_missing');
  return admitRequest(
    deps.decisions,
    tenantId,
    requestFor(binding, paymentCatalogueOperation(rail, 'collect'), country),
  );
}

/** FR-017: admit one SMS connection test on the official path or throw. */
export async function admitSmsConnectionTest(
  deps: IntegrationGateDeps,
  tenantId: string | undefined,
  provider: string,
  creds: Record<string, unknown>,
): Promise<ConnectionTestAdmission> {
  if (!SMS_PROVIDER_ALIASES.has(provider)) {
    refuseIntegration('official_path_absent');
  }
  if (!tenantId) refuseIntegration('tenant_missing');
  if (!deps.decisions || !deps.prisma) refuseIntegration('gate_unavailable');
  if (hasSecretPlaceholder(creds)) refuseIntegration('secret_placeholder');
  const binding = integrationBinding('sms', provider, creds);
  if (!binding) refuseIntegration('account_binding_undefined');
  const country = await countryOrNull(deps, tenantId);
  if (!country) refuseIntegration('country_missing');
  return admitRequest(
    deps.decisions,
    tenantId,
    requestFor(
      binding,
      SMS_DISPATCH_OPERATION,
      country,
      SMS_CONNECTION_TEST_PURPOSE,
    ),
  );
}

export interface DependentOperationVerdict {
  catalogue_operation_id: string;
  admitted: boolean;
  reason: string | null;
}

export interface ProviderCustodyReport {
  provider: string;
  /** Best projected status after this save; never ENABLED (FR-021). */
  provider_status: ProviderOperationStatus;
  revalidation_required: boolean;
  binding_changed: string[];
  decisions_invalidated: number;
  operations: DependentOperationVerdict[];
}

const ENABLEABLE = new Set<ProviderOperationStatus>(['ENABLED', 'SANDBOX']);

export interface ProviderCustodyOutcome {
  report: ProviderCustodyReport;
  /** Whether the save may store the integration as enabled/active. */
  enable_admitted: boolean;
}

function bindingChanges(
  type: string,
  provider: string,
  stored: Record<string, unknown> | null,
  next: Record<string, unknown>,
): string[] {
  if (!stored) return [];
  const a = integrationBinding(type, provider, stored);
  const b = integrationBinding(type, provider, next);
  const changed: string[] = [];
  if (a?.account_ref !== b?.account_ref) changed.push('account');
  if (a?.currency && b?.currency && a.currency !== b.currency) {
    changed.push('currency');
  }
  if (a?.product_version !== b?.product_version) changed.push('api_version');
  const oldKey = signingDigest(type, provider, stored);
  const newKey = signingDigest(type, provider, next);
  if (oldKey && newKey && oldKey !== newKey) changed.push('signing_key');
  return changed;
}

async function dependentVerdicts(
  deps: IntegrationGateDeps,
  decisions: ProviderDecisionsService,
  tenantId: string,
  rail: PaymentProviderRail | null,
  binding: IntegrationBinding | null,
  placeholder: boolean,
): Promise<DependentOperationVerdict[]> {
  if (!rail) return [];
  const ops = [
    paymentCatalogueOperation(rail, 'collect'),
    paymentCatalogueOperation(rail, 'refund'),
  ];
  const country = await countryOrNull(deps, tenantId);
  const preDenial = placeholder
    ? 'secret_placeholder'
    : !binding
      ? 'account_binding_undefined'
      : !binding.currency
        ? 'currency_missing'
        : !country
          ? 'country_missing'
          : null;
  const out: DependentOperationVerdict[] = [];
  for (const op of ops) {
    if (preDenial || !binding || !country) {
      out.push({
        catalogue_operation_id: op,
        admitted: false,
        reason: preDenial,
      });
      continue;
    }
    const v = await decisions.evaluate(
      tenantId,
      requestFor(binding, op, country),
    );
    const admitted = v.kind === 'allow' && !v.reconciliation_only;
    out.push({
      catalogue_operation_id: op,
      admitted,
      reason:
        v.kind === 'deny' ? v.reason : admitted ? null : 'reconciliation_only',
    });
  }
  return out;
}

/**
 * FR-018 / FR-020 / FR-021: custody bookkeeping for one credential save.
 * Invalidates the tenant's decisions that differ from the new binding (never
 * catalogue rows; ProviderDecisionsService scopes the update to tenant_id),
 * then re-evaluates the dependent operations against the new binding.
 */
export async function custodyOnSave(
  deps: IntegrationGateDeps,
  tenantId: string,
  type: string,
  provider: string,
  stored: Record<string, unknown> | null,
  next: Record<string, unknown>,
  now = new Date(),
): Promise<ProviderCustodyOutcome> {
  const decisionProvider = decisionProviderFor(type, provider);
  if (!decisionProvider) refuseIntegration('operation_undefined');
  const decisions = deps.decisions;
  if (!decisions || !deps.prisma) refuseIntegration('gate_unavailable');
  const binding = integrationBinding(type, provider, next);
  const binding_changed = bindingChanges(type, provider, stored, next);
  let invalidated: number;
  if (binding) {
    const newKey = signingDigest(type, provider, next);
    const change: ProviderBindingChange = {
      provider: binding.provider,
      account_ref: binding.account_ref,
      product_version: binding.product_version,
      ...(binding.currency !== undefined ? { currency: binding.currency } : {}),
      // A rotated signing key invalidates every decision bound to the old one.
      ...(binding_changed.includes('signing_key') && newKey
        ? { signing_key_ref: newKey }
        : {}),
    };
    invalidated = await decisions.invalidateOnChange(
      tenantId,
      change,
      `binding_changed:${binding_changed.join(',') || 'decision_binding'}`,
      now,
    );
  } else {
    // An undefined binding cannot be proved unchanged: fail closed.
    invalidated = await decisions.invalidateAllForProvider(
      tenantId,
      decisionProvider,
      'binding_undefined',
      now,
    );
  }
  const rail = paymentRailFor(type, provider);
  const placeholder = hasSecretPlaceholder(next);
  const operations = await dependentVerdicts(
    deps,
    decisions,
    tenantId,
    rail,
    binding,
    placeholder,
  );
  const status = productionSafeStatus(
    await decisions.status(tenantId, decisionProvider, now),
  );
  return {
    report: {
      provider: decisionProvider,
      provider_status: status,
      revalidation_required: invalidated > 0 || binding_changed.length > 0,
      binding_changed,
      decisions_invalidated: invalidated,
      operations,
    },
    // Payment rails: the collection operation itself; other gated providers
    // follow the management rule (only a SANDBOX/ENABLED projection enables).
    enable_admitted:
      !placeholder &&
      (rail ? operations[0]?.admitted === true : ENABLEABLE.has(status)),
  };
}
