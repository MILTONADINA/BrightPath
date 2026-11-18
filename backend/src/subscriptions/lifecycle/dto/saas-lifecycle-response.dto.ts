import { ApiProperty } from '@nestjs/swagger';
import {
  SAAS_LIFECYCLE_INTENT_STATUSES,
  SaasLifecycleBillingConsequencesDto,
  SaasLifecycleTermViewDto,
} from './saas-lifecycle-read.dto';

/**
 * Feature 93 mutation results (US-93.4..US-93.7). Money is an exact decimal
 * string with its ISO 4217 currency; instants are ISO-8601 strings.
 */

/** One collection intent (intentView). */
export class SaasLifecycleCollectionIntentViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) term_id!: string;
  @ApiProperty({ description: 'Exact decimal string' }) amount!: string;
  @ApiProperty() currency!: string;
  @ApiProperty({ enum: ['manual', 'provider'] }) method!: string;
  @ApiProperty({ enum: [...SAAS_LIFECYCLE_INTENT_STATUSES] }) status!: string;
  @ApiProperty({ format: 'uuid' }) effect_id!: string;
  @ApiProperty({ type: String, nullable: true }) evidence_ref!: string | null;
  @ApiProperty() version!: number;
}

/** POST /platform/subscriptions/:id/renewals: the one term and its intent. */
export class SaasLifecycleRenewalResultDto {
  @ApiProperty({ type: SaasLifecycleTermViewDto })
  term!: SaasLifecycleTermViewDto;
  @ApiProperty({ type: SaasLifecycleCollectionIntentViewDto })
  collection_intent!: SaasLifecycleCollectionIntentViewDto;
  @ApiProperty({ description: 'True when an existing pair was returned' })
  converged!: boolean;
}

/** GET /platform/subscriptions/:id/terms (keyset on term_no). */
export class SaasLifecycleTermPageDto {
  @ApiProperty({ type: [SaasLifecycleTermViewDto] })
  data!: SaasLifecycleTermViewDto[];
  @ApiProperty({ type: Number, nullable: true, description: 'Last term_no' })
  next_cursor!: number | null;
}

/** POST .../collection-intents/:intentId/reconciliation. */
export class SaasLifecycleReconcileResultDto {
  @ApiProperty({ type: SaasLifecycleCollectionIntentViewDto })
  collection_intent!: SaasLifecycleCollectionIntentViewDto;
  @ApiProperty() converged!: boolean;
}

/** Past-due entry or clearance: the subscription's new status and version. */
export class SaasLifecyclePastDueResultDto {
  @ApiProperty({ format: 'uuid' }) subscription_id!: string;
  @ApiProperty({ enum: ['past_due', 'active'] }) status!: string;
  @ApiProperty() version!: number;
}

/** POST /platform/subscriptions/:id/reactivation (blockers answer 409). */
export class SaasLifecycleReactivationResultDto {
  @ApiProperty({ format: 'uuid' }) subscription_id!: string;
  @ApiProperty({ enum: ['reactivation_pending'] }) status!: string;
  @ApiProperty({ type: SaasLifecycleTermViewDto })
  term!: SaasLifecycleTermViewDto;
  @ApiProperty() replayed!: boolean;
}

/** POST /subscription/cancellations: the one cancellation record. */
export class SaasLifecycleCancellationViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) subscription_id!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty({ format: 'date-time' }) effective_at!: string;
  @ApiProperty() reason!: string;
  @ApiProperty({ type: SaasLifecycleBillingConsequencesDto })
  billing_consequences!: SaasLifecycleBillingConsequencesDto;
  @ApiProperty({ enum: [true] }) tenant_retained!: true;
  @ApiProperty() replayed!: boolean;
}
