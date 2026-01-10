import {
  IsOptional,
  IsString,
  IsNumber,
  IsArray,
  IsObject,
  Min,
  Max,
} from 'class-validator';

/**
 * DTO for updating onboarding state
 * Used by PATCH /organization/onboarding-state
 */
export class UpdateOnboardingStateDto {
  @IsOptional()
  @IsString()
  persona?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(20)
  current_step?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  completed_steps?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  skipped_steps?: string[];

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
