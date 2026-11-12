import {
  IsOptional,
  IsString,
  IsNumber,
  IsArray,
  IsObject,
  Min,
  Max,
  MaxLength,
  ArrayMaxSize,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/**
 * DTO for updating onboarding state
 * Used by PATCH /organization/onboarding-state
 */
export class UpdateOnboardingStateDto {
  @ApiPropertyOptional({
    description: 'User persona (e.g. admin, teacher)',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  persona?: string;

  @ApiPropertyOptional({
    description: 'Current onboarding step number',
    minimum: 1,
    maximum: 20,
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(20)
  current_step?: number;

  @ApiPropertyOptional({
    description: 'List of completed step identifiers',
    type: [String],
    maxItems: 100,
  })
  @IsOptional()
  @ArrayMaxSize(100)
  @IsArray()
  @IsString({ each: true })
  @ArrayMaxSize(100)
  @MaxLength(255, { each: true })
  completed_steps?: string[];

  @ApiPropertyOptional({
    description: 'List of skipped step identifiers',
    type: [String],
    maxItems: 100,
  })
  @IsOptional()
  @ArrayMaxSize(100)
  @IsArray()
  @IsString({ each: true })
  @ArrayMaxSize(100)
  @MaxLength(255, { each: true })
  skipped_steps?: string[];

  @ApiPropertyOptional({
    description: 'Arbitrary metadata for the onboarding state',
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
