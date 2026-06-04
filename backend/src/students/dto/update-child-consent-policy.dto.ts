import { IsBoolean, IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Admin-configurable child-data-protection policy (COPPA / GDPR-K). All fields
 * optional — a partial update merges over the stored policy.
 */
export class UpdateChildConsentPolicyDto {
  @ApiPropertyOptional({
    description: 'Master switch — enforcement is off until enabled',
  })
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: 21,
    description: 'A student younger than this (years) is treated as a minor',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(21)
  minor_age_threshold?: number;

  @ApiPropertyOptional({
    enum: ['school_authorization', 'verifiable_parental_consent'],
  })
  @IsOptional()
  @IsIn(['school_authorization', 'verifiable_parental_consent'])
  consent_basis?: 'school_authorization' | 'verifiable_parental_consent';

  @ApiPropertyOptional({
    description: 'Require a named guardian + contact channel for a minor',
  })
  @IsOptional()
  @IsBoolean()
  require_guardian_for_minor?: boolean;
}
