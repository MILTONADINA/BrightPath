import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsBoolean,
  MaxLength,
  IsIn,
  IsNumber,
  Min,
  Max,
} from 'class-validator';

const TENANT_STATUSES = ['trial', 'active', 'suspended', 'cancelled'];
const TENANT_TIERS = ['trial', 'basic', 'standard', 'premium', 'enterprise'];

export class UpdateTenantDto {
  @ApiPropertyOptional({ description: 'Tenant name', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ description: 'Custom domain', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  domain?: string;

  @ApiPropertyOptional({ description: 'Status', enum: TENANT_STATUSES })
  @IsOptional()
  @IsIn(TENANT_STATUSES)
  status?: string;

  @ApiPropertyOptional({ description: 'Subscription tier', enum: TENANT_TIERS })
  @IsOptional()
  @IsIn(TENANT_TIERS)
  subscription_tier?: string;

  @ApiPropertyOptional({ description: 'ISO country code', maxLength: 2 })
  @IsOptional()
  @IsString()
  @MaxLength(2)
  country_code?: string;
}

export class UpsertSubscriptionPlanDto {
  @ApiPropertyOptional({
    description: 'Existing plan ID (uuid) — omit to create new',
  })
  @IsOptional()
  @IsString()
  id?: string;

  @ApiPropertyOptional({ description: 'Plan name', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ description: 'Plan tier', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  tier?: string;

  @ApiPropertyOptional({
    description: 'Monthly price in cents',
    maximum: 10_000_000,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(10_000_000)
  monthly_price?: number;

  @ApiPropertyOptional({
    description: 'Yearly price in cents',
    maximum: 10_000_000,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(10_000_000)
  yearly_price?: number;
}

export class UpdateSupportTicketDto {
  @ApiPropertyOptional({ description: 'Ticket status', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional({ description: 'Priority', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  priority?: string;

  @ApiPropertyOptional({ description: 'Assigned to user ID' })
  @IsOptional()
  @IsString()
  assigned_to?: string;
}

export class UpdateScheduledJobDto {
  @ApiPropertyOptional({ description: 'Whether the job is active' })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @ApiPropertyOptional({
    description: 'Cron schedule expression',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  schedule?: string;
}
