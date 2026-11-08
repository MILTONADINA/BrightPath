import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const FEE_POLICY_DUE_RULES = [
  'day_of_month',
  'days_after_issue',
] as const;
export const FEE_POLICY_STATUSES = ['draft', 'published'] as const;

/** Shared editable draft fields. Ambiguity is allowed in a draft and rejected at publish. */
class FeePolicyDraftFieldsDto {
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description:
      'Grade level cohort. Set this or cohort_all_grades, never both.',
  })
  @IsOptional()
  @IsUUID()
  cohort_grade_level_id?: string | null;

  @ApiPropertyOptional({
    description:
      'Explicit all-grades cohort. Set this or cohort_grade_level_id, never both.',
  })
  @IsOptional()
  @IsBoolean()
  cohort_all_grades?: boolean;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'ISO 4217 currency code, uppercase, three letters.',
    example: 'KES',
  })
  @IsOptional()
  @Matches(/^[A-Z]{3}$/)
  currency?: string | null;

  @ApiPropertyOptional({
    enum: FEE_POLICY_DUE_RULES,
    nullable: true,
    description: 'Due rule: day of month, or days after the issue date.',
  })
  @IsOptional()
  @IsIn(FEE_POLICY_DUE_RULES)
  due_rule?: (typeof FEE_POLICY_DUE_RULES)[number] | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description:
      'Due offset: 1-31 for day_of_month, 1-366 for days_after_issue.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(366)
  due_offset?: number | null;

  @ApiPropertyOptional({
    type: [String],
    description:
      'Ordered discount precedence, highest first. Unique entries, at most 10.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(64, { each: true })
  discount_precedence?: string[];

  @ApiPropertyOptional({
    type: [String],
    description: 'Fee structure IDs included in the policy. At most 100.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  fee_structure_ids?: string[];
}

export class CreateFeePolicyDto extends FeePolicyDraftFieldsDto {
  @ApiProperty({ description: 'Policy name', maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  @Matches(/\S/, { message: 'name must not be blank' })
  name!: string;

  @ApiProperty({
    description: 'Academic year the policy applies to',
    format: 'uuid',
  })
  @IsUUID()
  academic_year_id!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description:
      'Organization UUID. Omit for a tenant-wide policy; required for a school-scoped ADMIN with several schools.',
  })
  @IsOptional()
  @IsUUID()
  organization_id?: string | null;
}

/** Scope (tenant, organization, academic year) is fixed at creation. */
export class UpdateFeePolicyDto extends FeePolicyDraftFieldsDto {
  @ApiPropertyOptional({ description: 'Policy name', maxLength: 255 })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  @Matches(/\S/, { message: 'name must not be blank' })
  name?: string;

  @ApiProperty({
    description: 'Draft revision the caller last read. A mismatch returns 409.',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  expected_revision!: number;
}

export class PublishFeePolicyDto {
  @ApiProperty({
    description:
      'Draft revision being published. Publishing freezes exactly this revision.',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  expected_revision!: number;
}

export class FeePolicyListQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  academic_year_id?: string;

  @ApiPropertyOptional({ enum: FEE_POLICY_STATUSES })
  @IsOptional()
  @IsIn(FEE_POLICY_STATUSES)
  status?: (typeof FEE_POLICY_STATUSES)[number];

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Opaque continuation cursor from meta.nextCursor',
  })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  after?: string;
}
