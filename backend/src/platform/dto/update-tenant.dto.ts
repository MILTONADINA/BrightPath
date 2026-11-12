import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsBoolean,
  MaxLength,
  IsIn,
  IsUUID,
  IsObject,
} from 'class-validator';
import { IsExactMoney } from '../../common/exact-money.decorator';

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
  @IsUUID()
  id?: string;

  @ApiProperty({ description: 'Plan name', maxLength: 255 })
  @IsString()
  @MaxLength(255)
  name!: string;

  @ApiProperty({ description: 'Unique plan tier', maxLength: 50 })
  @IsString()
  @MaxLength(50)
  tier!: string;

  @ApiPropertyOptional({
    description: 'Monthly price in USD',
    type: String,
    example: '100.00',
    maximum: 10_000_000,
  })
  @IsOptional()
  @IsExactMoney({ min: '0', max: '10000000' })
  monthly_price?: string;

  @ApiPropertyOptional({
    description: 'Yearly price in USD',
    type: String,
    example: '1000.00',
    maximum: 10_000_000,
  })
  @IsOptional()
  @IsExactMoney({ min: '0', max: '10000000' })
  yearly_price?: string;

  @ApiPropertyOptional({
    description:
      'Authoritative feature grants (true = unlimited, positive integer = capped)',
    type: 'object',
    additionalProperties: {
      oneOf: [{ type: 'boolean' }, { type: 'integer', minimum: 0 }],
    },
  })
  @IsOptional()
  @IsObject()
  features?: Record<string, boolean | number>;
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

  @ApiPropertyOptional({ description: 'Assigned to user ID', maxLength: 64 })
  @IsOptional()
  @IsString()
  @MaxLength(64)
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
