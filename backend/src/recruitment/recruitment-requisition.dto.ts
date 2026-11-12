import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Exact decimal string, at most 4 fraction digits (money is never a JSON number). */
export const RECRUITMENT_DECIMAL_PATTERN = /^(0|[1-9]\d{0,15})(\.\d{1,4})?$/;
const CURRENCY_PATTERN = /^[A-Z]{3}$/;

/** Requisition content: every field is optional on the wire; publication enforces completeness. */
export class RecruitmentRequisitionContentDto {
  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  purpose?: string;

  @ApiPropertyOptional({ type: [String], maxItems: 50 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(200, { each: true })
  essential_criteria?: string[];

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  location?: string;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  terms_ref?: string;

  @ApiPropertyOptional({ type: 'string', example: '1200.00' })
  @IsOptional()
  @Matches(RECRUITMENT_DECIMAL_PATTERN)
  compensation_min?: string;

  @ApiPropertyOptional({ type: 'string', example: '1500.00' })
  @IsOptional()
  @Matches(RECRUITMENT_DECIMAL_PATTERN)
  compensation_max?: string;

  @ApiPropertyOptional({ example: 'KES', description: 'ISO 4217 code' })
  @IsOptional()
  @Matches(CURRENCY_PATTERN)
  currency?: string;

  @ApiPropertyOptional({ type: [String], format: 'uuid', maxItems: 50 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID('all', { each: true })
  reviewer_ids?: string[];

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    maxItems: 50,
    description: 'Staff user ids declared conflicted with this requisition.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID('all', { each: true })
  conflict_declarations?: string[];

  @ApiPropertyOptional({ type: [String], maxItems: 10 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  outreach_channels?: string[];
}

export class CreateRecruitmentRequisitionDto extends RecruitmentRequisitionContentDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id; a replay returns the same requisition.',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Leaf school of the requisition.',
  })
  @IsUUID()
  organization_id!: string;
}

export class EditRecruitmentRequisitionDto extends RecruitmentRequisitionContentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    type: Number,
    minimum: 1,
    description: 'Draft revision being edited.',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_revision!: number;
}

export class PublishRecruitmentRequisitionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    type: Number,
    minimum: 1,
    description:
      'The draft revision the publisher reviewed (stale review is refused).',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  reviewed_revision!: number;
}

export class SupersedeRecruitmentRequisitionDto extends RecruitmentRequisitionContentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}
