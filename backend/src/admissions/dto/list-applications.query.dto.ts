import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Application states the admissions transitions write today (DRAFT from lead
 * conversion, SUBMITTED by feature 05, then review, decision, offer, response and
 * withdrawal). The list filter accepts only these.
 */
export const ADMISSIONS_APPLICATION_STATES = [
  'DRAFT',
  'SUBMITTED',
  'UNDER_REVIEW',
  'DECIDED',
  'OFFERED',
  'ACCEPTED',
  'DECLINED',
  'WITHDRAWN',
] as const;

export type AdmissionsApplicationState =
  (typeof ADMISSIONS_APPLICATION_STATES)[number];

/**
 * Derived, closed display vocabulary (FR-005, US-04.4). There is deliberately no
 * ADMITTED or ENROLLED value: enrolment is a separate aggregate (FR-001), and any
 * multi-step or inconsistent combination reads as PENDING_NOT_ADMITTED.
 */
export const ADMISSIONS_DISPLAY_STATES = [
  'NOT_DECIDED',
  'DECIDED_NO_OFFER',
  'PENDING_NOT_ADMITTED',
  'OFFER_EXPIRED',
  'OFFER_ACCEPTED_NOT_ENROLLED',
  'DECLINED',
  'WITHDRAWN',
] as const;

export type AdmissionsDisplayState = (typeof ADMISSIONS_DISPLAY_STATES)[number];

/** `GET /admissions/applications` query (keyset, LIVE_KEYSET, limit <= 100). */
export class AdmissionsListApplicationsQueryDto {
  @ApiProperty({ format: 'uuid', description: 'School leaf organization id' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({ enum: ADMISSIONS_APPLICATION_STATES })
  @IsOptional()
  @IsIn(ADMISSIONS_APPLICATION_STATES)
  state?: AdmissionsApplicationState;

  @ApiPropertyOptional({
    maxLength: 2048,
    description: 'Opaque cursor: the last application id of the previous page',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

/** Scope selector for single-resource admissions reads. */
export class AdmissionsApplicationScopeQueryDto {
  @ApiProperty({ format: 'uuid', description: 'School leaf organization id' })
  @IsUUID()
  organization_id!: string;
}

/** `GET /leads/:id/follow-ups` query (keyset, limit <= 100). */
export class AdmissionsLeadFollowUpHistoryQueryDto {
  @ApiProperty({ format: 'uuid', description: 'School leaf organization id' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({
    maxLength: 2048,
    description: 'Opaque cursor: the last follow-up id of the previous page',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

// ---------------------------------------------------------------------------
// Response shapes (Swagger only; services return plain objects of these shapes)
// ---------------------------------------------------------------------------

export class AdmissionsPageMetaDto {
  @ApiProperty({ minimum: 1, maximum: 100 }) limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
}

export class AdmissionsApplicationQueueItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ enum: ADMISSIONS_APPLICATION_STATES }) state!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ enum: ADMISSIONS_DISPLAY_STATES })
  display_state!: AdmissionsDisplayState;
  @ApiProperty({
    type: Boolean,
    nullable: true,
    description: 'Null when no review exists yet',
  })
  evidence_changed_since_review!: boolean | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Freshness: last state change of the application',
  })
  updated_at!: Date;
}

export class AdmissionsApplicationQueuePageDto {
  @ApiProperty({ type: [AdmissionsApplicationQueueItemDto] })
  data!: AdmissionsApplicationQueueItemDto[];
  @ApiProperty({ type: AdmissionsPageMetaDto }) meta!: AdmissionsPageMetaDto;
}

export class AdmissionsReviewSummaryDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() review_state!: string;
  @ApiProperty({ type: 'object', additionalProperties: true })
  source_versions!: unknown;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

export class AdmissionsDecisionSummaryDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() outcome!: string;
  @ApiProperty() decision_version!: number;
  @ApiProperty() notice_state!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

export class AdmissionsOfferHistoryItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() offer_version!: number;
  @ApiProperty() offer_state!: string;
  @ApiProperty() terms_version!: string;
  @ApiProperty({ type: String, format: 'date-time' }) expires_at!: Date;
  @ApiProperty({ type: String, format: 'date' }) local_deadline!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  superseded_at!: Date | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  expired_at!: Date | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

export class AdmissionsCapacityReservationSummaryDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) offer_id!: string;
  @ApiProperty({ enum: ['RESERVED', 'RELEASED', 'EXPIRED'] }) state!: string;
  @ApiProperty({ type: String, format: 'date-time' }) expires_at!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  released_at!: Date | null;
}

export class AdmissionsOfferResponseSummaryDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) offer_id!: string;
  @ApiProperty() offer_version!: number;
  @ApiProperty({ enum: ['ACCEPTED', 'DECLINED', 'WITHDRAWN'] })
  response!: string;
  @ApiProperty() capacity_outcome!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

export class AdmissionsApplicationReadModelDto extends AdmissionsApplicationQueueItemDto {
  @ApiProperty({ type: AdmissionsReviewSummaryDto, nullable: true })
  latest_review!: AdmissionsReviewSummaryDto | null;
  @ApiProperty({ type: AdmissionsDecisionSummaryDto, nullable: true })
  decision!: AdmissionsDecisionSummaryDto | null;
  @ApiProperty({ type: AdmissionsOfferHistoryItemDto, nullable: true })
  current_offer!: AdmissionsOfferHistoryItemDto | null;
  @ApiProperty({
    type: [AdmissionsOfferHistoryItemDto],
    description: 'Offer versions newest first (supersession history, max 20)',
  })
  offer_history!: AdmissionsOfferHistoryItemDto[];
  @ApiProperty({
    type: AdmissionsCapacityReservationSummaryDto,
    nullable: true,
  })
  capacity_reservation!: AdmissionsCapacityReservationSummaryDto | null;
  @ApiProperty({ type: AdmissionsOfferResponseSummaryDto, nullable: true })
  offer_response!: AdmissionsOfferResponseSummaryDto | null;
}

export class AdmissionsPacketEvidenceRequestDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ description: 'Approved purpose code, never evidence content' })
  purpose!: string;
  @ApiProperty({
    description: 'Request delivery state; never a verification result',
  })
  delivery_state!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

export class AdmissionsPacketEvidenceItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) evidence_request_id!: string;
  @ApiProperty({ description: 'Approved purpose code, never evidence content' })
  purpose!: string;
  @ApiProperty() item_version!: number;
  @ApiProperty({
    description: 'Receipt state only. Never a verification result.',
  })
  receipt_state!: string;
  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Latest separate verification fact, or null when none has been recorded',
  })
  verification_state!: string | null;
}

export class AdmissionsPacketCorrectionDto {
  @ApiProperty() correction_version!: number;
  @ApiProperty() base_version!: number;
  @ApiProperty() correction_kind!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

export class AdmissionsPacketReviewDto {
  @ApiProperty() review_state!: string;
  @ApiProperty({ type: 'object', additionalProperties: true })
  source_versions!: unknown;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

/** FR-003 minimum decision packet: a closed field allowlist. */
export class AdmissionsReviewerPacketDto {
  @ApiProperty({ format: 'uuid' }) application_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() application_state!: string;
  @ApiProperty() application_version!: number;
  @ApiProperty({ type: [AdmissionsPacketEvidenceRequestDto] })
  evidence_requests!: AdmissionsPacketEvidenceRequestDto[];
  @ApiProperty({ type: [AdmissionsPacketEvidenceItemDto] })
  evidence_items!: AdmissionsPacketEvidenceItemDto[];
  @ApiProperty({ type: [AdmissionsPacketCorrectionDto] })
  corrections!: AdmissionsPacketCorrectionDto[];
  @ApiProperty({ type: AdmissionsPacketReviewDto, nullable: true })
  latest_review!: AdmissionsPacketReviewDto | null;
  @ApiProperty({ type: Boolean, nullable: true })
  evidence_changed_since_review!: boolean | null;
}

export class AdmissionsLeadFollowUpHistoryItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() purpose!: string;
  @ApiProperty() channel!: string;
  @ApiProperty() disposition!: string;
  @ApiProperty({
    description:
      'True when the attempt did not reach the intended contact (NO_ANSWER, PROVIDER_TIMEOUT, WRONG_RECIPIENT)',
  })
  delivery_failed!: boolean;
  @ApiProperty({ format: 'uuid' }) assigned_owner_id!: string;
  @ApiProperty({ format: 'uuid' }) recorded_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

export class AdmissionsLeadFollowUpHistoryPageDto {
  @ApiProperty({ type: [AdmissionsLeadFollowUpHistoryItemDto] })
  data!: AdmissionsLeadFollowUpHistoryItemDto[];
  @ApiProperty({ description: 'True when any recorded attempt is OPT_OUT' })
  opted_out!: boolean;
  @ApiProperty({ type: AdmissionsPageMetaDto }) meta!: AdmissionsPageMetaDto;
}
