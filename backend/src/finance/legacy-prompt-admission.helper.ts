import { isUUID } from 'class-validator';
import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  type OperationSeparationDecision,
  type ProviderEnvironment,
  type ProviderOperationDecisionFacts,
  admitProviderOperation,
} from '../common/graph-provider-money-messages-identity-policy-helper';
import { denialException } from './provider-money-messages-identity.helper';
import { auditOperation } from './provider-operation-store.helper';

/**
 * Feature 75 FR-005 / FR-006 / US-75.3: the pre-existing mobile-money prompt
 * routes (M-Pesa STK push, MTN and Airtel request-to-pay, subscription
 * M-Pesa) are each their own admitted PROMPT operation per provider.
 *
 * Before any dispatch the admission facts (provider, account, environment,
 * country, currency, leaf school) are derived SERVER-SIDE from the tenant's
 * stored gateway configuration and the tenant-scoped invoice, never from the
 * client body. The verdict comes from the same pure `admitProviderOperation`
 * rule as POST /finance/payment-prompts, so a COLLECTION or REFUND decision
 * never admits a prompt. Deny by default: no decision exists until an owner
 * approves one, so every route answers 403 until then.
 *
 * Provider ids are the lowercase gateway slugs, matching the decision DTO
 * vocabulary (`/^[a-z][a-z0-9_-]{1,59}$/`).
 */
export const LEGACY_PROMPT_PROVIDERS = ['mpesa', 'mtn', 'airtel'] as const;
export type LegacyPromptProvider = (typeof LEGACY_PROMPT_PROVIDERS)[number];

/** Where the obligation for a route lives. */
export type LegacyPromptSource = 'invoice' | 'subscription';

/** Server-derived admission facts; a null field is unresolved (denies). */
export interface LegacyPromptContext {
  readonly organizationId: string | null;
  readonly accountRef: string | null;
  readonly environment: ProviderEnvironment;
  readonly country: string | null;
  readonly currency: string | null;
}

/**
 * The platform subscription has no ADR-006 leaf school and its collecting
 * account is the platform's, not a tenant merchant binding. The decision
 * table is school-scoped, so no decision can match: this route stays denied
 * until the catalogue names a scope for it (open question, notes.md).
 */
export const UNRESOLVED_PROMPT_CONTEXT: LegacyPromptContext = {
  organizationId: null,
  accountRef: null,
  environment: 'SANDBOX',
  country: null,
  currency: null,
};

const ISO_COUNTRY = /^[A-Z]{2}$/;
const ISO_CURRENCY = /^[A-Z]{3}$/;

const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;

const code = (value: unknown, pattern: RegExp): string | null => {
  const raw = text(value);
  if (raw === null) return null;
  const upper = raw.toUpperCase();
  return pattern.test(upper) ? upper : null;
};

export interface LegacyPromptSources {
  invoice: { organization_id: string | null; currency: string | null } | null;
  /** Decrypted server config; only NON-secret fields are read here. */
  config: Record<string, unknown> | null;
  /** payment_gateway_settings.test_mode for the provider row. */
  testMode: boolean | null;
  /** tenants.country_code (ISO 3166-1 alpha-2). */
  tenantCountry: string | null;
}

/**
 * Pure derivation. Account: the M-Pesa business shortcode, or the explicit
 * non-secret `account_ref` of an MTN/Airtel config (MoMo has no other
 * non-secret account id). Country: the gateway's own `country`, else the
 * tenant's registered country. Currency: the invoice currency, unresolved
 * when the gateway is configured for a different settlement currency.
 */
export function promptContextFromSources(
  provider: LegacyPromptProvider,
  sources: LegacyPromptSources,
): LegacyPromptContext {
  const config = sources.config ?? {};
  const accountRef =
    provider === 'mpesa'
      ? text(config.business_shortcode)
      : text(config.account_ref);
  const sandbox =
    provider === 'mpesa'
      ? config.is_sandbox !== false
      : (sources.testMode ?? true);
  const invoiceCurrency = code(sources.invoice?.currency ?? null, ISO_CURRENCY);
  const configCurrency = code(config.currency, ISO_CURRENCY);
  const currency =
    configCurrency !== null && configCurrency !== invoiceCurrency
      ? null
      : invoiceCurrency;
  return {
    organizationId: sources.invoice?.organization_id ?? null,
    accountRef: sources.config ? accountRef : null,
    environment: sandbox ? 'SANDBOX' : 'LIVE',
    country:
      code(config.country, ISO_COUNTRY) ??
      code(sources.tenantCountry, ISO_COUNTRY),
    currency,
  };
}

/** Exact PROMPT admission for one server-derived context. */
export function decideLegacyPrompt(
  tenantId: string,
  provider: LegacyPromptProvider,
  context: LegacyPromptContext,
  decisions: readonly ProviderOperationDecisionFacts[],
  now: Date,
): OperationSeparationDecision {
  if (context.organizationId === null) {
    return { outcome: 'deny', reason: 'operation_not_admitted' };
  }
  return admitProviderOperation(
    {
      key: { family: 'MONEY', operation: 'PROMPT' },
      tenantId,
      organizationId: context.organizationId,
      provider,
      accountRef: context.accountRef ?? '',
      environment: context.environment,
      country: context.country ?? '',
      currency: context.currency,
    },
    decisions,
    now,
  );
}

/** Minimal settings surface the resolver needs (decrypted, server-only). */
export interface PromptGatewayConfigReader {
  getForTenant(
    tenantId: string,
    gateway: string,
  ): Promise<Record<string, unknown> | null>;
}

/** Resolve school identity only, before any gateway configuration is read. */
export async function resolveInvoicePromptOrganizationId(
  prisma: PrismaService,
  args: {
    tenantId: string;
    invoiceId: unknown;
    scope: ActorOrganizationScope | undefined;
  },
): Promise<string | null> {
  if (typeof args.invoiceId !== 'string' || !isUUID(args.invoiceId))
    return null;
  const invoice = await prisma.invoices.findFirst({
    where: {
      id: args.invoiceId,
      tenant_id: args.tenantId,
      deleted_at: null,
      ...(args.scope && !args.scope.tenantWide
        ? { organization_id: { in: [...args.scope.organizationIds] } }
        : {}),
    },
    select: { organization_id: true },
  });
  return invoice?.organization_id ?? null;
}

/**
 * Gather the admission facts for an invoice-anchored prompt. The invoice read
 * predicates tenant_id and, for a school-scoped caller, the caller's schools.
 */
export async function resolveInvoicePromptContext(
  prisma: PrismaService,
  gateways: PromptGatewayConfigReader,
  args: {
    tenantId: string;
    provider: LegacyPromptProvider;
    invoiceId: unknown;
    scope: ActorOrganizationScope | undefined;
  },
): Promise<LegacyPromptContext> {
  if (typeof args.invoiceId !== 'string' || !isUUID(args.invoiceId)) {
    return UNRESOLVED_PROMPT_CONTEXT;
  }
  const schoolScope =
    args.scope && !args.scope.tenantWide
      ? { organization_id: { in: [...args.scope.organizationIds] } }
      : {};
  const invoice = await prisma.invoices.findFirst({
    where: {
      id: args.invoiceId,
      tenant_id: args.tenantId,
      deleted_at: null,
      ...schoolScope,
    },
    select: { organization_id: true, currency: true },
  });
  if (!invoice) return UNRESOLVED_PROMPT_CONTEXT;
  let config: Record<string, unknown> | null;
  try {
    config = await gateways.getForTenant(args.tenantId, args.provider);
  } catch {
    // Undecryptable or unreadable config is unresolved, never "empty".
    config = null;
  }
  const [row, tenant] = await Promise.all([
    prisma.payment_gateway_settings.findFirst({
      where: { tenant_id: args.tenantId, gateway: args.provider },
      select: { test_mode: true },
    }),
    prisma.tenants.findUnique({
      where: { id: args.tenantId },
      select: { country_code: true },
    }),
  ]);
  return promptContextFromSources(args.provider, {
    invoice,
    config,
    testMode: row?.test_mode ?? null,
    tenantCountry: tenant?.country_code ?? null,
  });
}

/**
 * Admit or deny BEFORE any provider call. A denial writes the
 * `operation.admission.denied` audit fact (no payload) and throws the
 * registered domain error (403 OPERATION_NOT_ADMITTED / PROVIDER_ACCOUNT_MISMATCH,
 * 409 AUTHORITY_STALE). Returns the admitting decision id.
 */
export async function admitLegacyPrompt(
  prisma: PrismaService,
  args: {
    tenantId: string;
    actorId: string | null;
    provider: LegacyPromptProvider;
    context: LegacyPromptContext;
    decisions: readonly ProviderOperationDecisionFacts[];
  },
  now: Date,
): Promise<string> {
  const organizationId = args.context.organizationId;
  const verdict = decideLegacyPrompt(
    args.tenantId,
    args.provider,
    args.context,
    args.decisions,
    now,
  );
  if (verdict.outcome === 'allow') return verdict.decisionId;
  await auditOperation(prisma, {
    tenantId: args.tenantId,
    organizationId,
    actorId: args.actorId,
    action: 'operation.admission.denied',
    intentRef: null,
    operation: 'PROMPT',
    decisionId: null,
    outcome: verdict.reason,
  });
  throw denialException(verdict.reason);
}
