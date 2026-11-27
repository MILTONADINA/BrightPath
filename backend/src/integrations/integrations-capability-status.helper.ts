import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  ValidateNested,
} from 'class-validator';
import type { PrismaService } from '../prisma/prisma.service';
import {
  RELEASE_AUTHORITY_ENFORCED,
  ProviderBindingChange,
  ProviderCustodyVerdict,
  ProviderDenialReason,
  ProviderOperationDecision,
  ProviderOperationRequest,
  ProviderOperationStatus,
  decideProviderOperation,
  deriveOperationStatus,
} from '../common/graph-provider-custody-policy-helper';
import {
  DECISION_PUBLIC_SELECT,
  decisionScope,
  toPolicyDecision,
} from './provider-decisions.helper';
import { UpdateIntegrationDto } from './dto/update-integration.dto';

/**
 * Feature 73 candidate-versus-enabled projection and per-capability
 * degradation (FR-014, FR-015, FR-019, US-73.5, US-73.6).
 *
 * Pure projection over provider decisions plus one bounded, tenant-or-catalogue
 * scoped loader. Every capability (one decision row = one exact operation) is
 * evaluated on its own, so stale evidence for one capability can never disable
 * an unrelated one, and the least-privileged reconciliation verdict for an
 * already started effect is reported separately from the new-effect verdict.
 */

/** Hard ceiling for one batched decision read across a page of providers. */
export const DECISION_BATCH_LIMIT = 500;

/** integration_settings.integration_type of the SMS channel (FR-017). */
export const SMS_INTEGRATION_TYPE = 'sms';

/** Most-available first; used to project one provider-level status. */
const STATUS_RANK: readonly ProviderOperationStatus[] = [
  'ENABLED',
  'LIVE_PENDING_RELEASE',
  'SANDBOX',
  'NEEDS_REVALIDATION',
  'DISABLED',
  'CANDIDATE',
];

/** Statuses that are not usable for a new effect or an SMS purpose. */
const UNUSABLE: ReadonlySet<ProviderOperationStatus> =
  new Set<ProviderOperationStatus>([
    'CANDIDATE',
    'DISABLED',
    'NEEDS_REVALIDATION',
  ]);

/** Swagger enum of projected statuses (mutable copy for the decorator). */
export const CUSTODY_STATUSES: ProviderOperationStatus[] = [...STATUS_RANK];

/**
 * Tenant decisions plus control-plane catalogue rows for the given providers,
 * grouped by provider. Truncation at the ceiling can only hide decisions,
 * which projects as less available (fail-closed), never more.
 */
export async function loadDecisionsByProvider(
  prisma: PrismaService,
  tenantId: string,
  providers: readonly string[],
): Promise<Map<string, ProviderOperationDecision[]>> {
  const unique = [...new Set(providers)];
  const out = new Map<string, ProviderOperationDecision[]>();
  if (unique.length === 0) return out;
  const rows = await prisma.integration_provider_decisions.findMany({
    where: { AND: [decisionScope(tenantId), { provider: { in: unique } }] },
    select: DECISION_PUBLIC_SELECT,
    orderBy: { valid_from: 'desc' },
    take: DECISION_BATCH_LIMIT,
  });
  for (const row of rows) {
    const decision = toPolicyDecision(row);
    const list = out.get(decision.provider) ?? [];
    list.push(decision);
    out.set(decision.provider, list);
  }
  return out;
}

/**
 * FR-019: a decision counts as having a target account contract only when it
 * carries account_contract evidence with a digest. Expiry, revocation or
 * contradiction of that evidence is judged by the D2 policy (it degrades the
 * capability, it does not erase the contract).
 */
export function accountContractEvidenced(
  d: ProviderOperationDecision,
): boolean {
  return d.evidence.some(
    (e) => e.kind === 'account_contract' && e.digest.length > 0,
  );
}

/**
 * FR-014/FR-019: the verdict for one exact operation. Decisions with no
 * target account contract are candidates and can never admit anything; the
 * remaining decisions go to the D2 policy unchanged.
 */
export function evaluateCapability(
  req: ProviderOperationRequest,
  decisions: readonly ProviderOperationDecision[],
  now: Date,
  releaseAuthorityEnforced: boolean = RELEASE_AUTHORITY_ENFORCED,
): ProviderCustodyVerdict {
  const contracted = decisions.filter(accountContractEvidenced);
  const named = decisions.some(
    (d) =>
      d.provider === req.provider &&
      d.catalogue_operation_id === req.catalogue_operation_id,
  );
  const verdict = decideProviderOperation(
    req,
    contracted,
    now,
    releaseAuthorityEnforced,
  );
  if (verdict.kind === 'deny' && verdict.reason === 'no_decision' && named) {
    return { kind: 'deny', reason: 'candidate_only', decision_id: null };
  }
  return verdict;
}

/** The exact request a decision binds (server-derived, never caller input). */
export function requestFromDecision(
  d: ProviderOperationDecision,
  reconciliation: boolean,
): ProviderOperationRequest {
  return {
    catalogue_operation_id: d.catalogue_operation_id,
    provider: d.provider,
    product_version: d.product_version,
    country: d.country,
    currency: d.currency,
    account_ref: d.account_ref,
    signing_key_ref: d.signing_key_ref,
    environment: d.environment,
    purpose: d.admitted_purposes?.[0],
    reconciliation_of_started_effect: reconciliation,
  };
}

/** FR-021 status of one capability, with the FR-019 candidate rule applied. */
export function capabilityState(
  d: ProviderOperationDecision,
  now: Date,
  releaseAuthorityEnforced: boolean = RELEASE_AUTHORITY_ENFORCED,
): ProviderOperationStatus {
  if (!accountContractEvidenced(d)) return 'CANDIDATE';
  return deriveOperationStatus({
    decision: d,
    release_authority_enforced: releaseAuthorityEnforced,
    profile_admits_operation: releaseAuthorityEnforced,
    now,
  });
}

export interface IntegrationCapabilityStatus {
  catalogue_operation_id: string;
  provider: string;
  country: string;
  currency: string | null;
  environment: 'sandbox' | 'live';
  status: ProviderOperationStatus;
  new_effects_admitted: boolean;
  denial_reason: ProviderDenialReason | null;
  reconciliation_admitted: boolean;
}

/**
 * FR-014 / US-73.6: one row per current capability. A superseded row is
 * history and is not a capability. Each row is decided against itself only.
 */
export function capabilityStatuses(
  decisions: readonly ProviderOperationDecision[],
  now: Date,
  releaseAuthorityEnforced: boolean = RELEASE_AUTHORITY_ENFORCED,
): IntegrationCapabilityStatus[] {
  return decisions
    .filter((d) => d.status !== 'SUPERSEDED')
    .map((d) => {
      const fresh = evaluateCapability(
        requestFromDecision(d, false),
        [d],
        now,
        releaseAuthorityEnforced,
      );
      const reconcile = evaluateCapability(
        requestFromDecision(d, true),
        [d],
        now,
        releaseAuthorityEnforced,
      );
      return {
        catalogue_operation_id: d.catalogue_operation_id,
        provider: d.provider,
        country: d.country,
        currency: d.currency,
        environment: d.environment,
        status: capabilityState(d, now, releaseAuthorityEnforced),
        new_effects_admitted: fresh.kind === 'allow',
        denial_reason: fresh.kind === 'deny' ? fresh.reason : null,
        reconciliation_admitted: reconcile.kind === 'allow',
      };
    });
}

export interface IntegrationProviderProjection {
  custody_status: ProviderOperationStatus;
  /** FR-019: true when no decision carries a target account contract. */
  candidate: boolean;
  /** Only ENABLED capabilities are advertised (none until ADR-007 enforces). */
  advertised_operations: string[];
  capabilities: IntegrationCapabilityStatus[];
}

/** FR-019 / FR-021: the provider-level projection used by every read. */
export function projectProvider(
  decisions: readonly ProviderOperationDecision[],
  now: Date,
  releaseAuthorityEnforced: boolean = RELEASE_AUTHORITY_ENFORCED,
): IntegrationProviderProjection {
  const candidate = !decisions.some(accountContractEvidenced);
  if (candidate) {
    return {
      custody_status: 'CANDIDATE',
      candidate: true,
      advertised_operations: [],
      capabilities: [],
    };
  }
  const capabilities = capabilityStatuses(
    decisions,
    now,
    releaseAuthorityEnforced,
  );
  const statuses = capabilities.map((c) => c.status);
  return {
    custody_status:
      STATUS_RANK.find((s) => statuses.includes(s)) ?? 'CANDIDATE',
    candidate: false,
    advertised_operations: [
      ...new Set(
        capabilities
          .filter((c) => c.status === 'ENABLED')
          .map((c) => c.catalogue_operation_id),
      ),
    ],
    capabilities,
  };
}

/**
 * FR-017 (BP-BLUEPRINT-0289-R02-AC-001): enabling SMS needs a purpose that a
 * usable, contracted decision explicitly admits. A decision that lists no
 * purposes admits none for SMS (fail-closed).
 */
export function smsPurposeDenial(
  decisions: readonly ProviderOperationDecision[],
  purpose: string | undefined,
  now: Date,
): ProviderDenialReason | null {
  if (!purpose) return 'purpose_not_admitted';
  const admitted = decisions.some(
    (d) =>
      d.admitted_purposes?.includes(purpose) === true &&
      !UNUSABLE.has(capabilityState(d, now)),
  );
  return admitted ? null : 'purpose_not_admitted';
}

/** Projected statuses under which an operator may switch an integration on. */
const ENABLEABLE: ReadonlySet<ProviderOperationStatus> =
  new Set<ProviderOperationStatus>(['ENABLED', 'SANDBOX']);

/**
 * FR-019 / FR-017: why enabling an integration is refused, or null. A
 * candidate or degraded provider cannot be enabled; SMS additionally needs an
 * admitted purpose.
 */
export function enableDenial(
  decisions: readonly ProviderOperationDecision[],
  integrationType: string | undefined,
  purpose: string | undefined,
  now: Date,
): string | null {
  const view = projectProvider(decisions, now);
  if (!ENABLEABLE.has(view.custody_status)) {
    return view.candidate ? 'candidate_only' : 'not_enableable';
  }
  if (integrationType === SMS_INTEGRATION_TYPE) {
    return smsPurposeDenial(decisions, purpose, now);
  }
  return null;
}

/** FR-020: the binding change an update declares, or null when none. */
export function bindingChangeOf(
  provider: string,
  dto: ProviderCustodyBindingChangeDto | undefined,
): ProviderBindingChange | null {
  if (!dto) return null;
  const change: ProviderBindingChange = { provider };
  if (dto.account_ref !== undefined) change.account_ref = dto.account_ref;
  if (dto.currency !== undefined) change.currency = dto.currency;
  if (dto.signing_key_ref !== undefined) {
    change.signing_key_ref = dto.signing_key_ref;
  }
  if (dto.product_version !== undefined) {
    change.product_version = dto.product_version;
  }
  return Object.keys(change).length > 1 ? change : null;
}

// ------------------------------------------------------------------ DTOs
// Kept here because the feature's dto/ files belong to another work group;
// the integrator may move them into dto/provider-custody.dto.ts unchanged.

const REF = /^[A-Za-z0-9_.:\-]{1,200}$/;

/** FR-020: a declared change of account, currency, signing key or API version. */
export class ProviderCustodyBindingChangeDto {
  @ApiPropertyOptional({ description: 'New provider account reference' })
  @IsOptional()
  @IsString()
  @Matches(REF)
  account_ref?: string;

  @ApiPropertyOptional({
    description: 'New ISO 4217 currency; null when the operation has none',
    nullable: true,
    type: String,
    pattern: '^[A-Z]{3}$',
  })
  @IsOptional()
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  currency?: string | null;

  @ApiPropertyOptional({
    description: 'New signing-key reference (never key material)',
    nullable: true,
    type: String,
  })
  @IsOptional()
  @IsString()
  @Matches(REF)
  signing_key_ref?: string | null;

  @ApiPropertyOptional({ description: 'New provider API/product version' })
  @IsOptional()
  @IsString()
  @Length(1, 64)
  product_version?: string;
}

/** PATCH /integrations/:id body (feature 73 extension of the toggle DTO). */
export class ProviderCustodyIntegrationUpdateDto extends UpdateIntegrationDto {
  @ApiPropertyOptional({
    description:
      'Messaging purpose being enabled; required to enable SMS and must be admitted by a current decision',
    pattern: '^[a-z][a-z0-9_.]{1,63}$',
  })
  @IsOptional()
  @IsString()
  @Matches(/^[a-z][a-z0-9_.]{1,63}$/)
  purpose?: string;

  @ApiPropertyOptional({ type: () => ProviderCustodyBindingChangeDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => ProviderCustodyBindingChangeDto)
  binding_change?: ProviderCustodyBindingChangeDto;
}

/** Path for the reconcile view of one provider. */
export class ProviderCustodyReconciliationParamDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Validated but ignored; the tenant comes from the JWT',
  })
  @IsUUID()
  tenantId!: string;

  @ApiProperty({ example: 'mpesa', pattern: '^[a-z][a-z0-9_]{1,39}$' })
  @IsString()
  @Matches(/^[a-z][a-z0-9_]{1,39}$/)
  provider!: string;
}

export class ProviderCustodyCapabilityStatusDto {
  @ApiProperty() catalogue_operation_id!: string;
  @ApiProperty() provider!: string;
  @ApiProperty() country!: string;
  @ApiProperty({ nullable: true, type: String }) currency!: string | null;
  @ApiProperty({ enum: ['sandbox', 'live'] }) environment!: string;
  @ApiProperty({ enum: CUSTODY_STATUSES }) status!: string;
  @ApiProperty() new_effects_admitted!: boolean;
  @ApiProperty({ nullable: true, type: String }) denial_reason!: string | null;
  @ApiProperty() reconciliation_admitted!: boolean;
}

export class ProviderCustodyIntegrationViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() integration_type!: string;
  @ApiProperty() provider!: string;
  @ApiProperty({ nullable: true, type: Boolean }) is_active!: boolean | null;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' })
  last_synced_at!: string | null;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' })
  created_at!: string | null;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' })
  updated_at!: string | null;
  @ApiProperty({ enum: CUSTODY_STATUSES }) custody_status!: string;
  @ApiProperty() candidate!: boolean;
  @ApiProperty({ type: [String] }) advertised_operations!: string[];
  @ApiProperty({ type: [ProviderCustodyCapabilityStatusDto] })
  capabilities!: ProviderCustodyCapabilityStatusDto[];
  @ApiPropertyOptional() revalidation_required?: boolean;
  @ApiPropertyOptional() invalidated_decisions?: number;
}

export class ProviderCustodyCountryGatewayDto {
  @ApiProperty() provider!: string;
  @ApiProperty() name!: string;
  @ApiProperty() is_active!: boolean;
  @ApiProperty({ enum: CUSTODY_STATUSES }) custody_status!: string;
  @ApiProperty({ type: [String] }) advertised_operations!: string[];
}

export class ProviderCustodyCountryConfigDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ type: [ProviderCustodyCountryGatewayDto] })
  payment_gateways!: ProviderCustodyCountryGatewayDto[];
}

export class ProviderCustodyReconciliationViewDto {
  @ApiProperty() provider!: string;
  @ApiProperty({ type: [ProviderCustodyCapabilityStatusDto] })
  capabilities!: ProviderCustodyCapabilityStatusDto[];
}
