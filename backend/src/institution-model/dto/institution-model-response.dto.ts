import { ApiProperty } from '@nestjs/swagger';
import {
  INSTITUTION_OUTCOMES,
  SOURCE_CLASSES,
} from '../../common/graph-institution-model-policy-helper';
import { DELIVERY_MODES, PROMOTION_STATUSES } from './institution-model.dto';

/**
 * BPB-INSTITUTION-MODEL responses: the stored rows as the services return
 * them (timestamps serialise as ISO-8601 date-time strings).
 */
export class InstitutionModelSourceClaimRecordDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() claim_id!: string;
  @ApiProperty({ enum: SOURCE_CLASSES }) source_class!: string;
  @ApiProperty({ type: [String] }) source_trace!: string[];
  @ApiProperty({ enum: PROMOTION_STATUSES, nullable: true, type: String })
  requested_status!: string | null;
  @ApiProperty({ nullable: true, type: String })
  matrix_evidence_ref!: string | null;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty() intent_digest!: string;
  @ApiProperty({ format: 'uuid' }) created_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

export class InstitutionModelOutcomeApprovalRecordDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ enum: INSTITUTION_OUTCOMES }) outcome!: string;
  @ApiProperty({ enum: ['outcome', 'family'] }) scope!: string;
  @ApiProperty({ enum: ['approved', 'revoked'] }) status!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty() intent_digest!: string;
  @ApiProperty({ format: 'uuid' }) created_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

export class InstitutionModelOutcomeAccessDto {
  @ApiProperty({ enum: INSTITUTION_OUTCOMES })
  outcome!: (typeof INSTITUTION_OUTCOMES)[number];
  @ApiProperty() allowed!: boolean;
  @ApiProperty({
    enum: ['outcome_not_approved', 'family_inheritance_refused'],
    nullable: true,
    type: String,
  })
  refusal!: 'outcome_not_approved' | 'family_inheritance_refused' | null;
}

export class InstitutionModelMessageConsentRecordDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) subject_id!: string;
  @ApiProperty() purpose_id!: string;
  @ApiProperty() channel!: string;
  @ApiProperty() consent_granted!: boolean;
  @ApiProperty() purpose_enabled!: boolean;
  @ApiProperty() channel_enabled!: boolean;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  current_recipient_id!: string | null;
  @ApiProperty({ format: 'uuid' }) created_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: Date;
}

export class InstitutionModelThankYouMessageDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) subject_id!: string;
  @ApiProperty({ format: 'uuid' }) queued_recipient_id!: string;
  @ApiProperty() purpose_id!: string;
  @ApiProperty() channel!: string;
  @ApiProperty({ type: [String] }) body_fields!: string[];
  @ApiProperty() necessity_approved!: boolean;
  @ApiProperty({ enum: DELIVERY_MODES }) delivery_mode!: string;
  @ApiProperty() claims_provider_confirmation!: boolean;
  @ApiProperty({
    enum: ['queued', 'refused', 'sent_sandbox', 'recorded_manual'],
  })
  status!: string;
  @ApiProperty({ nullable: true, type: String }) refusal!: string | null;
  @ApiProperty({ nullable: true, type: String })
  sandbox_receipt_ref!: string | null;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty() intent_digest!: string;
  @ApiProperty({ format: 'uuid' }) created_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  dispatched_at!: Date | null;
}

/** One refused claim of the classification replay (`InstitutionModelClaimsService.replay`). */
export class InstitutionModelClaimReplayRefusalDto {
  @ApiProperty({ type: String }) claim_id!: string;
  @ApiProperty({
    type: String,
    enum: [
      'source_trace_missing',
      'sketch_cannot_be_promoted',
      'example_is_not_authority',
      'matrix_evidence_required',
    ],
  })
  refusal!: string;
  @ApiProperty({ type: String, enum: SOURCE_CLASSES }) source_class!: string;
}

/** `InstitutionModelClaimsService.replay`: the scanned page and its refusals only. */
export class InstitutionModelClaimReplayReportDto {
  @ApiProperty({ type: 'integer', description: 'Claims scanned on this page' })
  scanned!: number;
  @ApiProperty({ type: 'integer' }) page!: number;
  @ApiProperty({ type: 'integer' }) limit!: number;
  @ApiProperty({ type: [InstitutionModelClaimReplayRefusalDto] })
  refusals!: InstitutionModelClaimReplayRefusalDto[];
}
