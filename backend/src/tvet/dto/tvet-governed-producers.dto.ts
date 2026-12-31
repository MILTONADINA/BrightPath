import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  TvetGovernedDecisionDto,
  TvetGovernedRequestDto,
} from './tvet-governed-records.dto';

export class TvetCompetencyRuleRequestDto extends TvetGovernedRequestDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() programme_id!: string;
  @ApiProperty() @IsString() @Matches(/\S/) @MaxLength(100) rule_key!: string;
  @ApiProperty({ minimum: 0 })
  @IsInt()
  @Min(0)
  @Max(2147483646)
  base_version!: number;
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  certification_rule_version_id!: string;
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  accreditor_ref!: string;
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  mapping_evidence_ref!: string;
  @ApiProperty({ type: 'object', additionalProperties: true })
  @IsObject()
  definition!: Record<string, unknown>;
}

export class TvetOutcomeInvalidationRequestDto extends TvetGovernedRequestDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() outcome_id!: string;
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  expected_rule_version_id!: string;
}

export class TvetInvalidationReviewDto extends TvetGovernedDecisionDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  follow_up_ref!: string;
}

export class TvetRulePublicationQueryDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() organization_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() programme_id!: string;
  @ApiProperty() @IsString() @Matches(/\S/) @MaxLength(100) rule_key!: string;
  @ApiPropertyOptional({ minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  before_version?: number;
  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class TvetInvalidationReadQueryDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() organization_id!: string;
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  before_id?: string;
}

export class TvetRulePublicationView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() rule_key!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty() accreditor_ref!: string;
  @ApiProperty({ type: 'object', additionalProperties: true })
  definition!: Record<string, unknown>;
  @ApiProperty({ type: String, nullable: true }) approved_by!: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  approved_at!: Date | null;
  @ApiProperty({ type: String, nullable: true })
  certification_rule_version_id!: string | null;
  @ApiProperty({ type: String, nullable: true }) author_id!: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  effective_from!: Date | null;
  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  effective_until!: Date | null;
  @ApiProperty({ type: String, nullable: true }) supersedes!: string | null;
}

export class TvetRulePublicationPageView {
  @ApiProperty({ type: [TvetRulePublicationView] })
  data!: TvetRulePublicationView[];
  @ApiProperty({ type: Number, nullable: true }) next_cursor!: number | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

export class TvetInvalidationSourceView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) outcome_id!: string;
  @ApiProperty() reason!: string;
  @ApiProperty({ format: 'uuid' }) invalidated_by!: string;
  @ApiProperty({ format: 'uuid' }) rule_version_id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ format: 'uuid' }) author_id!: string;
  @ApiProperty({ type: String, nullable: true }) subject_id!: string | null;
  @ApiProperty() review_recorded!: boolean;
}

export class TvetInvalidationReviewRowView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) user_id!: string;
  @ApiProperty({ type: 'object', additionalProperties: true })
  changes!: Record<string, unknown>;
}

export class TvetInvalidationView {
  @ApiProperty({ type: TvetInvalidationSourceView })
  invalidation!: TvetInvalidationSourceView;
  @ApiProperty({ type: [TvetInvalidationReviewRowView] })
  reviews!: TvetInvalidationReviewRowView[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['RECORDED', 'REQUIRED'] }) review_state!: string;
}

export class TvetInvalidationReviewReceiptView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) invalidation_id!: string;
}
