import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Feature 93 read contracts (US-93.4, US-93.5, US-93.7; FR-007, FR-010,
 * FR-012, FR-013). Query DTOs are validated; response classes document the
 * wire shape the portal consumes (apps/portal/src/lib/api/saas-lifecycle/
 * types.ts). Money is an exact decimal string with its ISO 4217 currency and
 * is never summed across currencies.
 */

/** Keyset cursor: `<ISO instant>_<uuid>` of the last row seen. */
export const SAAS_LIFECYCLE_KEYSET_CURSOR =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z_[0-9a-fA-F-]{36}$/;

/** Encodes the keyset cursor of the last row of a page. */
export function saasLifecycleCursor(at: Date | null, id: string): string {
  return `${(at ?? new Date(0)).toISOString()}_${id}`;
}

function keysetParts(after?: string): { at: Date; id: string } | null {
  if (!after) return null;
  const cut = after.lastIndexOf('_');
  return { at: new Date(after.slice(0, cut)), id: after.slice(cut + 1) };
}

/**
 * Renewals-due filter: an active, not cancel-scheduled subscription whose
 * period ends at or before `dueBefore`, with no created-but-unsettled term
 * (that one is already in the collection queue), after the keyset cursor
 * `(current_period_end, id)`. A NULL cancel flag counts as not scheduled.
 */
export function saasLifecycleRenewalsDueWhere(
  dueBefore: Date,
  after?: string,
): Prisma.tenant_subscriptionWhereInput {
  const k = keysetParts(after);
  return {
    status: 'active',
    current_period_end: { not: null, lte: dueBefore },
    subscription_terms: { none: { status: 'pending_collection' } },
    AND: [
      {
        OR: [{ cancel_at_period_end: false }, { cancel_at_period_end: null }],
      },
      k
        ? {
            OR: [
              { current_period_end: { gt: k.at } },
              { current_period_end: k.at, id: { gt: k.id } },
            ],
          }
        : {},
    ],
  };
}

/** Collection-intent keyset: `(created_at, id) > cursor`. */
export function saasLifecycleIntentsKeyset(
  after?: string,
): Prisma.collection_intentsWhereInput {
  const k = keysetParts(after);
  if (!k) return {};
  return {
    OR: [{ created_at: { gt: k.at } }, { created_at: k.at, id: { gt: k.id } }],
  };
}

/** Bounded page size: default 25, at most 100. */
export function saasLifecyclePageSize(limit?: number): number {
  return Math.min(Math.max(limit ?? 25, 1), 100);
}

export const SAAS_LIFECYCLE_INTENT_STATUSES = [
  'pending',
  'settled',
  'failed',
  'indeterminate',
] as const;

class SaasLifecycleKeysetQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Keyset cursor returned as next_cursor by the previous page',
    maxLength: 80,
  })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  @Matches(SAAS_LIFECYCLE_KEYSET_CURSOR)
  after?: string;
}

export class SaasLifecycleRenewalsDueQueryDto extends SaasLifecycleKeysetQueryDto {
  @ApiPropertyOptional({
    description:
      'Include subscriptions whose period ends at or before this instant (ISO 8601 with offset). Defaults to database now; no horizon is invented.',
  })
  @IsOptional()
  @IsDateString({ strict: true })
  due_before?: string;
}

export class SaasLifecycleCollectionIntentsQueryDto extends SaasLifecycleKeysetQueryDto {
  @ApiPropertyOptional({ enum: [...SAAS_LIFECYCLE_INTENT_STATUSES] })
  @IsOptional()
  @IsIn([...SAAS_LIFECYCLE_INTENT_STATUSES])
  status?: (typeof SAAS_LIFECYCLE_INTENT_STATUSES)[number];
}

export class SaasLifecycleEligibilityQueryDto {
  @ApiPropertyOptional({
    description:
      'Reference to the newly approved terms the reactivation would run under',
    maxLength: 128,
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  new_terms_ref?: string;
}

// ------------------------------------------------------------- responses

export class SaasLifecycleTermViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() term_no!: number;
  @ApiProperty({ format: 'date-time' }) starts_at!: string;
  @ApiProperty({ format: 'date-time' }) ends_at!: string;
  @ApiProperty() plan_version_id!: string;
  @ApiProperty() price_version_id!: string;
  @ApiProperty({ example: 'KES' }) currency!: string;
  @ApiProperty({ example: '1500.000000', description: 'Exact decimal string' })
  amount!: string;
  @ApiProperty() status!: string;
  @ApiProperty() source!: string;
}

export class SaasLifecycleStandingNoticeDto {
  @ApiProperty({
    example: 'MINIMUM_RIGHTS_RETAINED',
    enum: [
      'MINIMUM_RIGHTS_RETAINED',
      'CANCELLATION_EFFECTIVE',
      'PAYMENT_BEING_CONFIRMED',
    ],
  })
  code!: string;
  @ApiProperty() message!: string;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  effective_at!: string | null;
  @ApiPropertyOptional({
    type: [String],
    description:
      'FR-010 operations the tenant keeps while restricted (minimum-rights notice only)',
  })
  retained_operations?: string[];
}

export class SaasLifecycleStandingPaymentDto {
  @ApiProperty({ enum: [...SAAS_LIFECYCLE_INTENT_STATUSES] })
  status!: string;
  @ApiProperty({ type: Boolean }) indeterminate!: boolean;
  @ApiProperty({
    format: 'date-time',
    nullable: true,
    type: String,
    description:
      'Next server confirmation attempt; null while no confirmation schedule is approved',
  })
  next_check_at!: string | null;
}

export class SaasLifecycleCurrencyConsequenceDto {
  @ApiProperty() currency!: string;
  @ApiProperty() settled!: string;
  @ApiProperty() outstanding!: string;
  @ApiProperty() refunded!: string;
  @ApiProperty() forgiven!: string;
}

export class SaasLifecycleBillingConsequencesDto {
  @ApiProperty({ type: [SaasLifecycleCurrencyConsequenceDto] })
  currencies!: SaasLifecycleCurrencyConsequenceDto[];
  @ApiPropertyOptional() refund_row?: string;
}

export class SaasLifecycleStandingCancellationDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'date-time' }) effective_at!: string;
  @ApiProperty({ type: SaasLifecycleBillingConsequencesDto, nullable: true })
  billing_consequences!: SaasLifecycleBillingConsequencesDto | null;
}

export class SaasLifecycleStandingDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() status!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ example: 'Africa/Nairobi' }) timezone!: string;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  current_period_start!: string | null;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  current_period_end!: string | null;
  @ApiProperty({ type: SaasLifecycleTermViewDto, nullable: true })
  current_term!: SaasLifecycleTermViewDto | null;
  @ApiProperty({ nullable: true, type: String })
  policy_version!: string | null;
  @ApiProperty({ type: [SaasLifecycleStandingNoticeDto] })
  notices!: SaasLifecycleStandingNoticeDto[];
  @ApiProperty({ type: SaasLifecycleStandingPaymentDto, nullable: true })
  payment!: SaasLifecycleStandingPaymentDto | null;
  @ApiProperty({ type: SaasLifecycleStandingCancellationDto, nullable: true })
  cancellation!: SaasLifecycleStandingCancellationDto | null;
  @ApiProperty({ type: [String] })
  admitted_operations!: string[];
}

export class SaasLifecycleStandingResponseDto {
  @ApiProperty({
    type: SaasLifecycleStandingDto,
    nullable: true,
    description: 'Null when the tenant has no subscription (no invented plan)',
  })
  subscription!: SaasLifecycleStandingDto | null;
}

export class SaasLifecycleRenewalDueRowDto {
  @ApiProperty({ format: 'uuid' }) subscription_id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ nullable: true, type: String }) tenant_name!: string | null;
  @ApiProperty() status!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ nullable: true, type: String }) timezone!: string | null;
  @ApiProperty({ nullable: true, type: Number })
  current_term_no!: number | null;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  current_period_end!: string | null;
  @ApiProperty() next_term_no!: number;
}

export class SaasLifecycleRenewalsDuePageDto {
  @ApiProperty({ type: [SaasLifecycleRenewalDueRowDto] })
  data!: SaasLifecycleRenewalDueRowDto[];
  @ApiProperty({ nullable: true, type: String }) next_cursor!: string | null;
}

export class SaasLifecycleCollectionIntentRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) subscription_id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ nullable: true, type: String }) tenant_name!: string | null;
  @ApiProperty({ format: 'uuid' }) term_id!: string;
  @ApiProperty({ nullable: true, type: Number }) term_no!: number | null;
  @ApiProperty({ description: 'Exact decimal string' }) amount!: string;
  @ApiProperty() currency!: string;
  @ApiProperty({ enum: ['manual', 'provider'] }) method!: string;
  @ApiProperty({ enum: [...SAAS_LIFECYCLE_INTENT_STATUSES] }) status!: string;
  @ApiProperty() indeterminate!: boolean;
  @ApiProperty() disputed!: boolean;
  @ApiProperty({ format: 'uuid' }) effect_id!: string;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  next_check_at!: string | null;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  created_at!: string | null;
}

export class SaasLifecycleCollectionIntentsPageDto {
  @ApiProperty({ type: [SaasLifecycleCollectionIntentRowDto] })
  data!: SaasLifecycleCollectionIntentRowDto[];
  @ApiProperty({ nullable: true, type: String }) next_cursor!: string | null;
}

export class SaasLifecycleReactivationEligibilityDto {
  @ApiProperty({ format: 'uuid' }) subscription_id!: string;
  @ApiProperty() status!: string;
  @ApiProperty() version!: number;
  @ApiProperty({
    description: 'True when the current state may be reactivated at all',
  })
  state_reactivatable!: boolean;
  @ApiProperty() eligible!: boolean;
  @ApiProperty({
    type: [String],
    enum: [
      'PROFILE_STALE',
      'INDETERMINATE_EFFECT',
      'EVIDENCE_EXPIRED',
      'QUOTA_EXCEEDED',
      'ARTIFACT_INCOMPATIBLE',
    ],
  })
  blockers!: string[];
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  evaluated_at!: string | null;
}

// ------------------------------------------------------------ projections

const isoOrNull = (d: Date | null | undefined) => (d ? d.toISOString() : null);

export const SAAS_LIFECYCLE_MINIMUM_RIGHTS_MESSAGE =
  'You can still sign in, dispute a charge, request your data and contact support.';

/**
 * FR-010 / Screen Requirements: policy-derived notices with effective times.
 * The minimum-rights notice carries the retained operations (decided default
 * plus any the signed policy adds); nothing here invents a policy value.
 */
export function saasLifecycleStandingNotices(input: {
  restricted: boolean;
  restrictedSince: Date | null;
  retainedOperations: readonly string[];
  cancellationEffectiveAt: Date | null;
  paymentIndeterminate: boolean;
}): SaasLifecycleStandingNoticeDto[] {
  const notices: SaasLifecycleStandingNoticeDto[] = [];
  if (input.restricted)
    notices.push({
      code: 'MINIMUM_RIGHTS_RETAINED',
      message: SAAS_LIFECYCLE_MINIMUM_RIGHTS_MESSAGE,
      effective_at: isoOrNull(input.restrictedSince),
      retained_operations: [...new Set(input.retainedOperations)],
    });
  if (input.cancellationEffectiveAt)
    notices.push({
      code: 'CANCELLATION_EFFECTIVE',
      message:
        'Service stops at the effective time. Your school and its data are kept.',
      effective_at: input.cancellationEffectiveAt.toISOString(),
    });
  if (input.paymentIndeterminate)
    notices.push({
      code: 'PAYMENT_BEING_CONFIRMED',
      message: 'A payment is being confirmed. Nothing changes until it is.',
      effective_at: null,
    });
  return notices;
}

/** FR-012 operator row: one intent, exact decimal, its own currency. */
export function saasLifecycleCollectionIntentRow(i: {
  id: string;
  subscription_id: string;
  tenant_id: string;
  term_id: string;
  amount: { toFixed(dp: number): string };
  currency: string;
  method: string;
  status: string;
  disputed: boolean;
  effect_id: string;
  created_at: Date | null;
  term?: { term_no: number } | null;
  subscription?: { tenants?: { name: string } | null } | null;
}): SaasLifecycleCollectionIntentRowDto {
  return {
    id: i.id,
    subscription_id: i.subscription_id,
    tenant_id: i.tenant_id,
    tenant_name: i.subscription?.tenants?.name ?? null,
    term_id: i.term_id,
    term_no: i.term?.term_no ?? null,
    amount: i.amount.toFixed(6),
    currency: i.currency,
    method: i.method,
    status: i.status,
    indeterminate: i.status === 'indeterminate',
    disputed: i.disputed,
    effect_id: i.effect_id,
    // No confirmation schedule is approved yet (open question O-93-R1).
    next_check_at: null,
    created_at: isoOrNull(i.created_at),
  };
}

/** The cancellation as the standing view shows it (consequences as recorded). */
export function saasLifecycleStandingCancellation(
  c: { id: string; effective_at: Date; consequences: unknown } | null,
): SaasLifecycleStandingCancellationDto | null {
  if (!c) return null;
  return {
    id: c.id,
    effective_at: c.effective_at.toISOString(),
    billing_consequences:
      (c.consequences as SaasLifecycleBillingConsequencesDto | null) ?? null,
  };
}

/** FR-007 operator row: the next term number is derived, never invented. */
export function saasLifecycleRenewalDueRow(
  r: {
    id: string;
    tenant_id: string;
    status: string;
    version: number;
    current_period_end: Date | null;
    tenants?: { name: string; timezone: string } | null;
  },
  currentTermNo: number | null,
  lastTermNo: number | null,
): SaasLifecycleRenewalDueRowDto {
  return {
    subscription_id: r.id,
    tenant_id: r.tenant_id,
    tenant_name: r.tenants?.name ?? null,
    status: r.status,
    version: r.version,
    timezone: r.tenants?.timezone ?? null,
    current_term_no: currentTermNo,
    current_period_end: isoOrNull(r.current_period_end),
    next_term_no: (lastTermNo ?? 0) + 1,
  };
}
