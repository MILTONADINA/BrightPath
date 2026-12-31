import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  FINANCE_CURRENCY_PATTERN,
  FINANCE_EXACT_MONEY_PATTERN,
} from '../finance-collection-intent.helper';
import {
  LIST_CURSOR_ID_DTO_PATTERN,
  LIST_CURSOR_MAX_LENGTH,
  LIST_CURSOR_QUERY_DESCRIPTION,
  LIST_CURSOR_RESPONSE_DESCRIPTION,
} from '../../common/bound-list-cursor.helper';

export const FINANCE_FEE_ITEM_DUE_RULES = [
  'day_of_month',
  'days_after_issue',
] as const;
export type FinanceFeeItemDueRule = (typeof FINANCE_FEE_ITEM_DUE_RULES)[number];

export const FINANCE_FEE_ITEM_STATUSES = ['current', 'superseded'] as const;
export type FinanceFeeItemStatus = (typeof FINANCE_FEE_ITEM_STATUSES)[number];

/**
 * Fields that may change in a supersede. School, cohort, academic period and
 * currency are the item's scope and never change: a different scope is a new
 * item (FR-014, BP-FEE-ITEM-AC-001). No discount field exists, so no
 * staff-child or sibling discount can be applied silently.
 */
export class FinanceFeeItemTermsDto {
  @ApiProperty({ minLength: 1, maxLength: 255 })
  @IsString()
  @Length(1, 255)
  name!: string;

  @ApiProperty({ minLength: 1, maxLength: 50 })
  @IsString()
  @Length(1, 50)
  category!: string;

  @ApiProperty({ example: '1500.00', pattern: '^\\d+\\.\\d{2}$' })
  @IsString()
  @Matches(FINANCE_EXACT_MONEY_PATTERN)
  amount!: string;

  @ApiProperty({ enum: FINANCE_FEE_ITEM_DUE_RULES })
  @IsIn(FINANCE_FEE_ITEM_DUE_RULES)
  due_rule!: FinanceFeeItemDueRule;

  @ApiProperty({
    minimum: 1,
    maximum: 366,
    description: 'Day of month (1..31) or days after issue (1..366)',
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(366)
  due_offset!: number;
}

/** Create the first version of one fee item under an exact scope. */
export class FinanceFeeItemCreateDto extends FinanceFeeItemTermsDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (ZERO_OR_ONE)',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'ADR-006 leaf school' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  academic_year_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description: 'Omit for a year-wide item',
  })
  @IsOptional()
  @IsUUID()
  term_id?: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Cohort grade level; required, never all students by default',
  })
  @IsUUID()
  cohort_grade_level_id!: string;

  @ApiProperty({ example: 'KES', pattern: '^[A-Z]{3}$' })
  @IsString()
  @Matches(FINANCE_CURRENCY_PATTERN)
  currency!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'The fee structure this item replaces (FR-019.a)',
  })
  @IsOptional()
  @IsUUID()
  replaces_fee_structure_id?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'The fee item this item replaces (FR-019.a)',
  })
  @IsOptional()
  @IsUUID()
  replaces_fee_item_id?: string;
}

/** Supersede the current version: compare-and-set on `expected_version`. */
export class FinanceFeeItemSupersedeDto extends FinanceFeeItemTermsDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (ZERO_OR_ONE)',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Version the caller last read',
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;

  @ApiProperty({
    example: 'KES',
    pattern: '^[A-Z]{3}$',
    description: 'Must equal the current version currency',
  })
  @IsString()
  @Matches(FINANCE_CURRENCY_PATTERN)
  currency!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Must equal the current version school',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Must equal the current version cohort',
  })
  @IsUUID()
  cohort_grade_level_id!: string;
}

export class FinanceFeeItemListQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  academic_year_id?: string;

  @ApiPropertyOptional({ enum: FINANCE_FEE_ITEM_STATUSES })
  @IsOptional()
  @IsIn(FINANCE_FEE_ITEM_STATUSES)
  status?: FinanceFeeItemStatus;

  @ApiPropertyOptional({
    description: LIST_CURSOR_QUERY_DESCRIPTION,
    maxLength: LIST_CURSOR_MAX_LENGTH,
  })
  @IsOptional()
  @IsString()
  @MaxLength(LIST_CURSOR_MAX_LENGTH)
  @Matches(LIST_CURSOR_ID_DTO_PATTERN)
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class FinanceFeeItemResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) item_key!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ enum: FINANCE_FEE_ITEM_STATUSES })
  status!: FinanceFeeItemStatus;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  supersedes_id!: string | null;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) academic_year_id!: string;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  term_id!: string | null;
  @ApiProperty({ format: 'uuid' }) cohort_grade_level_id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() category!: string;
  @ApiProperty({ example: '1500.00' }) amount!: string;
  @ApiProperty({ example: 'KES' }) currency!: string;
  @ApiProperty({ enum: FINANCE_FEE_ITEM_DUE_RULES })
  due_rule!: FinanceFeeItemDueRule;
  @ApiProperty() due_offset!: number;
}

export class FinanceFeeItemPageDto {
  @ApiProperty({ type: [FinanceFeeItemResponseDto] })
  data!: FinanceFeeItemResponseDto[];
  @ApiProperty({
    nullable: true,
    type: String,
    description: LIST_CURSOR_RESPONSE_DESCRIPTION,
  })
  next_cursor!: string | null;
  @ApiProperty({ description: 'True when no further page exists' })
  complete!: boolean;
}
