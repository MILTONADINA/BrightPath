import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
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

  @ApiPropertyOptional({ description: 'Total max points for the rubric' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  max_points?: number;

  @ApiPropertyOptional({
    description: 'Whether this rubric is a reusable template',
  })
  @IsOptional()
  @IsBoolean()
  is_template?: boolean;
}
