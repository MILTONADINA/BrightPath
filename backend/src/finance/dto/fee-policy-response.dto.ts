import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** One fee policy version as returned by every fee-policy operation (a full row). */
export class FeePolicyVersionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) policy_id!: string;
  @ApiProperty({ enum: ['draft', 'published'] }) status!: string;
  @ApiProperty({ type: 'integer', minimum: 1 }) revision!: number;
  @ApiProperty({ type: 'integer', minimum: 1, nullable: true })
  version_no!: number | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  organization_id!: string | null;
  @ApiProperty({ format: 'uuid' }) academic_year_id!: string;
  @ApiProperty({ maxLength: 255 }) name!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  cohort_grade_level_id!: string | null;
  @ApiProperty() cohort_all_grades!: boolean;
  @ApiProperty({ type: String, nullable: true, example: 'KES' })
  currency!: string | null;
  @ApiProperty({
    enum: ['day_of_month', 'days_after_issue'],
    nullable: true,
    type: String,
  })
  due_rule!: string | null;
  @ApiProperty({ type: 'integer', nullable: true, minimum: 1, maximum: 366 })
  due_offset!: number | null;
  @ApiProperty({ type: [String], maxItems: 10 })
  discount_precedence!: string[];
  @ApiProperty({
    type: [String],
    maxItems: 100,
    items: { type: 'string', format: 'uuid' },
  })
  fee_structure_ids!: string[];
  @ApiProperty({
    type: [String],
    maxItems: 100,
    items: { type: 'string', format: 'uuid' },
  })
  fee_item_ids!: string[];
  @ApiProperty({ type: 'array', items: { type: 'object' } })
  lines!: Record<string, unknown>[];
  @ApiPropertyOptional({
    description:
      'Draft reads only: a referenced fee cannot be resolved, so the preview lines are incomplete and publication is refused.',
  })
  preview_incomplete?: boolean;
  @ApiPropertyOptional({
    type: [String],
    description: 'Draft reads only: names of the fees that cannot be resolved.',
  })
  missing_fees?: string[];
  @ApiProperty({ format: 'uuid' }) created_by!: string;
  @ApiProperty({ format: 'uuid' }) updated_by!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  published_by!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  published_at!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: string;
}

export class FeePolicyPageMetaResponseDto {
  @ApiProperty({ minimum: 0 }) total!: number;
  @ApiProperty({ minimum: 1, maximum: 100 }) limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
}

export class FeePolicyPageResponseDto {
  @ApiProperty({ type: [FeePolicyVersionResponseDto] })
  data!: FeePolicyVersionResponseDto[];
  @ApiProperty({ type: FeePolicyPageMetaResponseDto })
  meta!: FeePolicyPageMetaResponseDto;
}
