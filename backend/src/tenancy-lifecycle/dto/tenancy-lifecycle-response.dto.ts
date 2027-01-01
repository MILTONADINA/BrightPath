import { ApiProperty } from '@nestjs/swagger';

/**
 * Response shapes of the tenancy-lifecycle routes (INV-CONTRACT-023). These
 * services return whole Prisma rows, so each class lists every column of its
 * model in `prisma/schema.prisma` in wire form (Decimal as string, Timestamptz
 * as date-time, nullable columns nullable). The per-controller
 * `*.response-shape.spec.ts` proves the property sets match.
 */

/** A whole `commercial_offers` row. */
export class CommercialOfferView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) offer_key!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String }) plan_code!: string;
  @ApiProperty({ type: String, format: 'uuid' }) eligible_tenant_id!: string;
  @ApiProperty({ type: String, nullable: true }) cohort!: string | null;
  @ApiProperty({ type: String }) country_code!: string;
  @ApiProperty({ type: String }) currency!: string;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'numeric(14,2) as a decimal string; null is unpriced',
  })
  price_amount!: string | null;
  @ApiProperty({ type: String }) billing_period!: string;
  @ApiProperty({ type: String }) tax_code!: string;
  @ApiProperty({
    type: String,
    description: 'numeric(6,4) as a decimal string',
  })
  tax_rate!: string;
  @ApiProperty({ type: 'object', additionalProperties: true })
  entitlements!: Record<string, unknown>;
  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Feature key to the published feature version it names',
  })
  feature_versions!: Record<string, unknown>;
  @ApiProperty({ type: 'integer', nullable: true }) trial_days!: number | null;
  @ApiProperty({ type: String, nullable: true })
  trial_conversion!: string | null;
  @ApiProperty({ type: String }) terms_ref!: string;
  @ApiProperty({ type: String }) state!: string;
  @ApiProperty({ type: String, format: 'uuid' }) authored_by!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  approved_by!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  approved_at!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) valid_from!: string;
  @ApiProperty({ type: String, format: 'date-time' }) valid_to!: string;
  /** BP-SAAS-ACTIVATE: when the activated subscription's entitlement ends; null = open-ended. */
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  entitlement_ends_at!: string | null;
  @ApiProperty({ type: String }) intent_id!: string;
  @ApiProperty({ type: String }) request_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `CommercialOfferService.listForOperator`. */
export class CommercialOfferPageView {
  @ApiProperty({ type: String, enum: ['LIVE_KEYSET'] })
  pagination!: string;
  @ApiProperty({ type: [CommercialOfferView] }) items!: CommercialOfferView[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

/** One live offer addressed to the tenant, with the digest of its terms. */
export class TenantOfferEntryView {
  @ApiProperty({ type: CommercialOfferView }) offer!: CommercialOfferView;
  @ApiProperty({ type: String }) terms_digest!: string;
}

/** `TenantOfferView` (commercial-offer.service.ts): `offers` only when available. */
export class TenantOffersView {
  @ApiProperty({ type: String, enum: ['unavailable', 'available'] })
  status!: string;
  @ApiProperty({
    type: [TenantOfferEntryView],
    required: false,
    description: 'Present only when status is available',
  })
  offers?: TenantOfferEntryView[];
}

/** A whole `school_name_versions` row. */
export class SchoolNameVersionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String }) display_name!: string;
  @ApiProperty({ type: String }) previous_name!: string;
  @ApiProperty({ type: String }) intent_id!: string;
  @ApiProperty({ type: String }) request_digest!: string;
  @ApiProperty({ type: String, format: 'uuid' }) actor_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** A whole `tenant_restrictions` row (`TenantRestrictionRow`). */
export class TenantRestrictionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String }) kind!: string;
  @ApiProperty({ type: String }) state!: string;
  @ApiProperty({ type: String, format: 'date-time' }) effective_at!: string;
  @ApiProperty({ type: String }) reason!: string;
  @ApiProperty({ type: String, format: 'uuid' }) restricted_by!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  lift_effective_at!: string | null;
  @ApiProperty({ type: String, nullable: true }) lift_reason!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  lifted_by!: string | null;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** A whole `tenant_subscription_terms` row. */
export class TenantSubscriptionTermsView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) offer_id!: string;
  @ApiProperty({ type: 'integer' }) offer_version!: number;
  @ApiProperty({ type: String }) state!: string;
  @ApiProperty({ type: String, nullable: true }) evidence_ref!: string | null;
  @ApiProperty({ type: String, format: 'uuid' }) effect_id!: string;
  @ApiProperty({ type: String }) intent_id!: string;
  @ApiProperty({ type: String }) request_digest!: string;
  @ApiProperty({ type: String, format: 'uuid' }) activated_by!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  activated_at!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'A payment is held for reconciliation',
  })
  held_reason!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  paid_evidence_at!: string | null;
}

/** The tenant_subscription row activation set (BP-SAAS-ACTIVATE row 3). */
export class ActivatedSubscriptionResponse {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) status!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  current_period_end!: string | null;
}

/** Activation's answer: the terms, plus the subscription row it set (null while pending_evidence). */
export class TenantSubscriptionActivationView extends TenantSubscriptionTermsView {
  @ApiProperty({ type: ActivatedSubscriptionResponse, nullable: true })
  subscription!: ActivatedSubscriptionResponse | null;
}

/** A whole `tenant_trials` row. */
export class TenantTrialView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) offer_id!: string;
  @ApiProperty({ type: 'integer' }) offer_version!: number;
  @ApiProperty({ type: String, format: 'date-time' }) starts_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) ends_at!: string;
  @ApiProperty({ type: String }) conversion!: string;
  @ApiProperty({ type: String }) state!: string;
  @ApiProperty({ type: String }) intent_id!: string;
  @ApiProperty({ type: String }) request_digest!: string;
  @ApiProperty({ type: String, format: 'uuid' }) started_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}
