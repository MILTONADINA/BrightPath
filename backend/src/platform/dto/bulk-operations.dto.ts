import {
  IsArray,
  IsBoolean,
  IsIn,
  IsString,
  IsUUID,
  ArrayMinSize,
  ArrayMaxSize,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

const ALLOWED_TIERS = [
  'trial',
  'starter',
  'basic',
  'professional',
  'enterprise',
] as const;

/** Bulk mass-email to the admins of the selected tenants. */
export class BulkEmailDto {
  @ApiProperty({ description: 'Tenant ids to target', type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsUUID('4', { each: true })
  tenantIds!: string[];

  @ApiProperty({ description: 'Email subject' })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  subject!: string;

  @ApiProperty({ description: 'Email body (plain text or HTML)' })
  @IsString()
  @MinLength(1)
  @MaxLength(20000)
  body!: string;
}

/** Bulk subscription-tier change for the selected tenants. */
export class BulkPlanDto {
  @ApiProperty({ description: 'Tenant ids to target', type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsUUID('4', { each: true })
  tenantIds!: string[];

  @ApiProperty({
    description: 'Target subscription tier',
    enum: ALLOWED_TIERS,
  })
  @IsString()
  @IsIn(ALLOWED_TIERS)
  tier!: (typeof ALLOWED_TIERS)[number];
}

/** Bulk feature-flag rollout for the selected tenants. */
export class BulkFeatureDto {
  @ApiProperty({ description: 'Tenant ids to target', type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsUUID('4', { each: true })
  tenantIds!: string[];

  @ApiProperty({ description: 'Feature flag key' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  feature!: string;

  @ApiProperty({ description: 'Whether to enable (true) or disable (false)' })
  @IsBoolean()
  enabled!: boolean;
}
