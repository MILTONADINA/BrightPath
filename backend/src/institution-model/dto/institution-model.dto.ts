import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';
import {
  INSTITUTION_OUTCOMES,
  SOURCE_CLASSES,
} from '../../common/graph-institution-model-policy-helper';

export const PROMOTION_STATUSES = ['implemented', 'approved'] as const;
export const DELIVERY_MODES = ['provider', 'manual_receipt'] as const;

/** Every write names the school it acts for; the service re-checks it. */
export class SchoolScopedDto {
  @ApiProperty({ format: 'uuid', description: 'Leaf school (ADR-006).' })
  @IsUUID()
  organization_id!: string;
}

/** FR-002: one source-classified claim, optionally with a promotion request. */
export class RecordSourceClaimDto extends SchoolScopedDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (idempotency).',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 120 })
  @IsString()
  @Length(1, 120)
  claim_id!: string;

  @ApiProperty({ enum: SOURCE_CLASSES })
  @IsIn(SOURCE_CLASSES)
  source_class!: (typeof SOURCE_CLASSES)[number];

  @ApiProperty({ type: [String], description: 'Where the claim came from.' })
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @Length(1, 300, { each: true })
  source_trace!: string[];

  @ApiPropertyOptional({ enum: PROMOTION_STATUSES })
  @IsOptional()
  @IsIn(PROMOTION_STATUSES)
  requested_status?: (typeof PROMOTION_STATUSES)[number];

  @ApiPropertyOptional({ maxLength: 300 })
  @IsOptional()
  @IsString()
  @Length(1, 300)
  matrix_evidence_ref?: string;
}

/** FR-001: approval of exactly one institution outcome. */
export class RecordOutcomeApprovalDto extends SchoolScopedDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: INSTITUTION_OUTCOMES })
  @IsIn(INSTITUTION_OUTCOMES)
  outcome!: (typeof INSTITUTION_OUTCOMES)[number];

  @ApiProperty({
    enum: ['outcome', 'family'],
    description: 'A family scope is recorded but never approves an outcome.',
  })
  @IsIn(['outcome', 'family'])
  scope!: 'outcome' | 'family';

  @ApiProperty({ enum: ['approved', 'revoked'] })
  @IsIn(['approved', 'revoked'])
  status!: 'approved' | 'revoked';
}

/** Pagination shared by the replay list (page size at most 100). */
export class PagedSchoolQueryDto extends SchoolScopedDto {
  @ApiPropertyOptional({ default: 50, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ default: 1, minimum: 1, maximum: 1000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  page?: number;
}

/** FR-012: current consent and recipient facts for one subject, purpose, channel. */
export class SetMessageConsentDto extends SchoolScopedDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  subject_id!: string;

  @ApiProperty({ maxLength: 120 })
  @IsString()
  @Length(1, 120)
  purpose_id!: string;

  @ApiProperty({ maxLength: 40 })
  @IsString()
  @Length(1, 40)
  channel!: string;

  @ApiProperty()
  @IsBoolean()
  consent_granted!: boolean;

  @ApiProperty()
  @IsBoolean()
  purpose_enabled!: boolean;

  @ApiProperty()
  @IsBoolean()
  channel_enabled!: boolean;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  current_recipient_id?: string | null;
}

/** FR-012: a thank-you message queued for later dispatch. */
export class QueueThankYouDto extends SchoolScopedDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  subject_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Recipient at queue time.' })
  @IsUUID()
  recipient_id!: string;

  @ApiProperty({ maxLength: 120 })
  @IsString()
  @Length(1, 120)
  purpose_id!: string;

  @ApiProperty({ maxLength: 40 })
  @IsString()
  @Length(1, 40)
  channel!: string;

  @ApiProperty({
    type: [String],
    description: 'Template fields the message carries, e.g. amount, purpose.',
  })
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @Length(1, 60, { each: true })
  body_fields!: string[];

  @ApiProperty()
  @IsBoolean()
  necessity_approved!: boolean;

  @ApiProperty({ enum: DELIVERY_MODES })
  @IsIn(DELIVERY_MODES)
  delivery_mode!: (typeof DELIVERY_MODES)[number];

  @ApiProperty({
    description: 'True when the text claims a provider confirmed the payment.',
  })
  @IsBoolean()
  claims_provider_confirmation!: boolean;
}

/** Dispatch names the school it acts for, like every other write. */
export class DispatchThankYouDto extends SchoolScopedDto {}
