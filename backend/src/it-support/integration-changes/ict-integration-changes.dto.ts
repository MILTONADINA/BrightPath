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
import { IsIctOpaqueReference } from '../services/ict-reference.validator';

/** Closed change-state vocabulary, mirrored by the migration CHECK. */
export const ICT_INTEGRATION_CHANGE_STATES = [
  'proposed',
  'approved',
  'rejected',
  'applied',
] as const;
export type IctIntegrationChangeState =
  (typeof ICT_INTEGRATION_CHANGE_STATES)[number];

export const ICT_INTEGRATION_REVIEW_DECISIONS = ['approve', 'reject'] as const;
export type IctIntegrationReviewDecision =
  (typeof ICT_INTEGRATION_REVIEW_DECISIONS)[number];

const OPAQUE = {
  minLength: 1,
  maxLength: 128,
  pattern: '^[A-Za-z0-9._:-]{1,128}$',
} as const;

export class IctIntegrationChangeProposeDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (ZERO_OR_ONE)',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'ICT service record the change targets',
  })
  @IsUUID()
  service_id!: string;

  @ApiProperty({
    ...OPAQUE,
    description:
      'Opaque reference to the exact provider account; never a credential',
  })
  @IsIctOpaqueReference()
  provider_account_ref!: string;

  @ApiProperty({
    ...OPAQUE,
    description: 'Opaque reference to the exact environment',
  })
  @IsIctOpaqueReference()
  environment!: string;

  @ApiProperty({
    ...OPAQUE,
    description:
      'Opaque reference to the approved configuration; never the configuration secret',
  })
  @IsIctOpaqueReference()
  configuration_ref!: string;
}

export class IctIntegrationChangeReviewDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (ZERO_OR_ONE)',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Version the reviewer read (compare-and-set)',
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  version!: number;

  @ApiProperty({ enum: ICT_INTEGRATION_REVIEW_DECISIONS })
  @IsIn(ICT_INTEGRATION_REVIEW_DECISIONS)
  decision!: IctIntegrationReviewDecision;

  @ApiProperty({
    ...OPAQUE,
    description: 'Provider account the reviewer saw; bound by the review',
  })
  @IsIctOpaqueReference()
  provider_account_ref!: string;

  @ApiProperty({
    ...OPAQUE,
    description: 'Environment the reviewer saw; bound by the review',
  })
  @IsIctOpaqueReference()
  environment!: string;

  @ApiProperty({
    ...OPAQUE,
    description: 'Opaque reference to the reviewer evidence',
  })
  @IsIctOpaqueReference()
  reviewer_evidence_ref!: string;
}

export class IctIntegrationChangeApplyDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (ZERO_OR_ONE)',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Version the caller read (compare-and-set)',
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  version!: number;
}

export class IctIntegrationChangeListQueryDto {
  @ApiPropertyOptional({ description: 'Opaque cursor from meta.nextCursor' })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  after?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class IctIntegrationChangeResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) service_id!: string;
  @ApiProperty() provider_account_ref!: string;
  @ApiProperty() environment!: string;
  @ApiProperty() configuration_ref!: string;
  @ApiProperty({ enum: ICT_INTEGRATION_CHANGE_STATES })
  state!: IctIntegrationChangeState;
  @ApiProperty({ format: 'uuid' }) proposed_by!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) reviewed_by!:
    string | null;
  @ApiProperty({ type: String, nullable: true })
  reviewed_provider_account_ref!: string | null;
  @ApiProperty({ type: String, nullable: true }) reviewed_environment!:
    string | null;
  @ApiProperty({ type: String, nullable: true }) reviewer_evidence_ref!:
    string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  reviewed_at!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) applied_by!:
    string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  applied_at!: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Opaque provider receipt; null unless a provider effect is evidenced',
  })
  provider_receipt_ref!: string | null;
  @ApiProperty() version!: number;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

export class IctIntegrationChangePageMetaDto {
  @ApiProperty() total!: number;
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
}

export class IctIntegrationChangePageDto {
  @ApiProperty({ type: IctIntegrationChangeResponseDto, isArray: true })
  data!: IctIntegrationChangeResponseDto[];
  @ApiProperty({ type: IctIntegrationChangePageMetaDto })
  meta!: IctIntegrationChangePageMetaDto;
}
