import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Patch a grading rubric's metadata. `is_active` is intentionally absent: the
 * grading_rubrics table has no is_active column yet (owner-gated migration), so
 * the portal must not send it. Tenant context is resolved from the JWT.
 */
export class UpdateRubricDto {
  @ApiPropertyOptional({ description: 'Rubric name', maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @ApiPropertyOptional({ description: 'Rubric description', maxLength: 5000 })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({
    description: 'Total max points for the rubric',
    minimum: 0,
    maximum: 99999999.99,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  // grading_rubrics.max_points is @db.Decimal(10,2) — cap at the column max.
  // PATCH previously carried NO upper bound while the sibling create DTO did
  // (create-rubric.dto.ts:110), so the update path was an unguarded route to a
  // Postgres numeric overflow; that code is unmapped in prisma-error.mapper.ts
  // and so surfaced as a bare 500 instead of a field-level 400.
  @Max(99999999.99)
  max_points?: number;

  @ApiPropertyOptional({
    description: 'Whether this rubric is a reusable template',
  })
  @IsOptional()
  @IsBoolean()
  is_template?: boolean;
}
