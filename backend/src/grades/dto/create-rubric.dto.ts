import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * One performance level inside a rubric criterion. The portal sends
 * `points`/`sort_order`, which map to rubric_levels.points/order_index.
 */
export class CreateRubricLevelDto {
  @ApiProperty({ description: 'Level name', maxLength: 200 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name!: string;

  @ApiPropertyOptional({ description: 'Level description', maxLength: 5000 })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiProperty({ description: 'Points awarded at this level' })
  @IsNumber()
  @Min(0)
  // rubric_levels.points is @db.Decimal(6,2) — cap at the column max so an
  // out-of-range value returns 400, not a Postgres 22003 → unhandled 500.
  @Max(9999.99)
  points!: number;

  @ApiProperty({ description: 'Display order (0-based)' })
  @IsInt()
  @Min(0)
  // INV-CONTRACT-007 / INV-VERIFY-013: rubric_levels.order_index is int4;
  // cap nested writers before one bad level aborts the entire transaction.
  @Max(100_000)
  sort_order!: number;
}

/** One criterion (row) of the rubric, with its performance levels. */
export class CreateRubricCriterionDto {
  @ApiProperty({ description: 'Criterion name', maxLength: 200 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name!: string;

  @ApiPropertyOptional({
    description: 'Criterion description',
    maxLength: 5000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiProperty({ description: 'Max points for this criterion' })
  @IsNumber()
  @Min(0)
  // rubric_criteria.max_points is @db.Decimal(6,2) — cap at the column max.
  @Max(9999.99)
  points!: number;

  @ApiProperty({ description: 'Display order (0-based)' })
  @IsInt()
  @Min(0)
  // Same int4 contract for rubric_criteria.order_index.
  @Max(100_000)
  sort_order!: number;

  @ApiProperty({
    description: 'Performance levels (max 50)',
    type: [CreateRubricLevelDto],
  })
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CreateRubricLevelDto)
  levels!: CreateRubricLevelDto[];
}

/**
 * Create a grading rubric with nested criteria and levels. Tenant context is
 * resolved from the JWT — never accepted from the body.
 */
export class CreateRubricDto {
  @ApiProperty({ description: 'Rubric name', maxLength: 200 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name!: string;

  @ApiPropertyOptional({ description: 'Rubric description', maxLength: 5000 })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiProperty({ description: 'Total max points for the rubric' })
  @IsNumber()
  @Min(0)
  // grading_rubrics.max_points is @db.Decimal(10,2) — cap at the column max.
  @Max(99999999.99)
  max_points!: number;

  @ApiPropertyOptional({
    description: 'Whether this rubric is a reusable template',
  })
  @IsOptional()
  @IsBoolean()
  is_template?: boolean;

  @ApiPropertyOptional({
    description: 'Rubric criteria (max 100)',
    type: [CreateRubricCriterionDto],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => CreateRubricCriterionDto)
  criteria?: CreateRubricCriterionDto[];
}
