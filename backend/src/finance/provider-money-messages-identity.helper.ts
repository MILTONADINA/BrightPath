import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  type ActorOrganizationScope,
  type ActorRoleRow,
  rolesEffectiveInOrganization,
  scopeCoversOrganization,
} from '../common/organization-scope.helper';
import {
  type ProviderOperationCapability,
  type ProviderOperationGrants,
  isStoredGrants,
  rolesHoldCapability,
} from '../common/capabilities/provider-money-messages-identity.capabilities';
import {
  type OperationDenialReason,
  type OperationEffectInputs,
  type ProviderEnvironment,
  type ProviderOperationRequest,
  type SeparatedOperation,
  parsePositiveMinorUnits,
} from '../common/graph-provider-money-messages-identity-policy-helper';
import { isSupportedCurrencyCode } from '../common/iso-currency';
import type { EffectRow, IntentRow } from './provider-operation-store.helper';
import { financeForbidden } from './finance-refusal';

/** The verified caller of a feature-75 route; never client-supplied. */
export interface ProviderOperationActor {
  tenantId: string;
  userId: string;
  roleRows: readonly ActorRoleRow[];
  scope: ActorOrganizationScope;
  /** True only when this request's session proved a second factor. */
  secondFactorVerified?: boolean;
}

/** Normalized, server-side form of a create request. */
export interface ProviderOperationCommand {
  operation: SeparatedOperation;
  intentId: string;
  organizationId: string;
  provider: string;
  accountRef: string;
  environment: ProviderEnvironment;
  country: string;
  amountMinor: string | null;
  currency: string | null;
  payerId: string | null;
  recipientRef: string | null;
  obligationRef: string | null;
}

export const CAPABILITY_FOR: Readonly<
  Record<SeparatedOperation, ProviderOperationCapability>
> = {
  MANDATE: 'finance.mandate.create',
  PAYOUT: 'finance.payout.create',
  PROMPT: 'finance.prompt.send',
  TOKENIZE: 'finance.tokenize.start',
};

/**
 * Fail closed unless the caller holds the exact capability in that school. The
 * bound source reads stored grants; a role row for another school contributes
 * nothing to the scope.
 */
export async function assertCapabilityInSchool(
  actor: ProviderOperationActor,
  grants: ProviderOperationGrants,
  capability: ProviderOperationCapability,
  organizationId: string,
): Promise<void> {
  if (!scopeCoversOrganization(actor.scope, organizationId)) {
    throw financeForbidden('Your role is not scoped to that school');
  }
  const held = isStoredGrants(grants)
    ? await grants.holds({
        tenantId: actor.tenantId,
        userId: actor.userId,
        organizationId,
        capability,
        secondFactorVerified: actor.secondFactorVerified === true,
      })
    : rolesHoldCapability(
        grants,
        rolesEffectiveInOrganization(actor.roleRows, organizationId),
        capability,
      );
  if (!held) {
    throw financeForbidden(`Capability ${capability} is not granted`);
  }
}

/** FR-013: exact minor units with an explicit ISO currency, or null for TOKENIZE. */
export function exactAmount(command: ProviderOperationCommand): bigint | null {
  if (command.operation === 'TOKENIZE') return null;
  const amount = parsePositiveMinorUnits(command.amountMinor);
  if (
    amount === null ||
    !command.currency ||
    !isSupportedCurrencyCode(command.currency)
  ) {
    throw new DomainException(
      ErrorCode.PAYMENT_INVALID_AMOUNT,
      'A positive integer minor-unit amount and a supported ISO currency are required',
    );
  }
  return amount;
}

export function admissionRequest(
  tenantId: string,
  c: Pick<
    ProviderOperationCommand,
    | 'operation'
    | 'organizationId'
    | 'provider'
    | 'accountRef'
    | 'environment'
    | 'country'
    | 'currency'
  >,
): ProviderOperationRequest {
  return {
    key: { family: 'MONEY', operation: c.operation },
    tenantId,
    organizationId: c.organizationId,
    provider: c.provider,
    accountRef: c.accountRef,
    environment: c.environment,
    country: c.country.toUpperCase(),
    currency: c.currency ? c.currency.toUpperCase() : null,
  };
}

export function commandFromIntent(intent: IntentRow): ProviderOperationCommand {
  return {
    operation: intent.operation as SeparatedOperation,
    intentId: intent.intent_id,
    organizationId: intent.organization_id,
    provider: intent.provider,
    accountRef: intent.account_ref,
    environment: intent.environment as ProviderEnvironment,
    country: intent.country,
    amountMinor:
      intent.amount_minor === null ? null : String(intent.amount_minor),
    currency: intent.currency,
    payerId: intent.payer_id,
    recipientRef: intent.recipient_ref,
    obligationRef: intent.obligation_ref,
  };
}

export function digestInputs(
  c: ProviderOperationCommand,
): OperationEffectInputs {
  return {
    operation: c.operation,
    organizationId: c.organizationId,
    provider: c.provider,
    accountRef: c.accountRef,
    amountMinor: c.amountMinor,
    currency: c.currency,
    payerId: c.payerId,
    recipientRef: c.recipientRef,
    obligationRef: c.obligationRef,
  };
}

export function denialException(
  reason: OperationDenialReason,
): DomainException {
  switch (reason) {
    case 'provider_account_mismatch':
      return new DomainException(
        ErrorCode.PROVIDER_ACCOUNT_MISMATCH,
        'The provider or account is not the one this operation is admitted for',
      );
    case 'authority_stale':
    case 'authority_revoked':
      return new DomainException(
        ErrorCode.PROVIDER_AUTHORITY_STALE,
        'The authority for this operation is no longer current',
      );
    default:
      return new DomainException(
        ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
        'This exact provider operation is not admitted',
        { reason },
      );
  }
}

/** Client view: amounts as strings, no provider token, no decision secrets. */
export interface ProviderOperationView {
  id: string;
  intent_id: string;
  operation: string;
  organization_id: string;
  state: string;
  effect_id: string | null;
  provider_reference: string | null;
  amount_minor: string | null;
  currency: string | null;
  hosted_entry_ref?: string | null;
  created_at: string;
  updated_at: string;
}

export function toOperationView(
  intent: IntentRow,
  effect: EffectRow | null,
  hostedEntryRef?: string | null,
): ProviderOperationView {
  return {
    id: intent.id,
    intent_id: intent.intent_id,
    operation: intent.operation,
    organization_id: intent.organization_id,
    state: intent.state,
    effect_id: effect?.id ?? null,
    provider_reference: effect?.provider_ref ?? null,
    amount_minor:
      intent.amount_minor === null ? null : String(intent.amount_minor),
    currency: intent.currency,
    ...(hostedEntryRef !== undefined
      ? { hosted_entry_ref: hostedEntryRef }
      : {}),
    created_at: intent.created_at.toISOString(),
    updated_at: intent.updated_at.toISOString(),
  };
}
