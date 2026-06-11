import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

/**
 * Body for POST /organization/plan/upgrade and /organization/plan/downgrade.
 * The tenant is derived from the JWT; only the target plan (and, for upgrades,
 * the billing cycle) is accepted.
 */
export class ChangePlanDto {
  @ApiProperty({
    description: 'Target plan id (plan_catalog/plan_definitions)',
  })
  @IsUUID()
  planId!: string;

  @ApiPropertyOptional({
    description: 'Billing cycle for the new plan',
    enum: ['monthly', 'yearly'],
  })
  @IsOptional()
  @IsIn(['monthly', 'yearly'])
  billingCycle?: 'monthly' | 'yearly';
}

/**
 * Body for POST /organization/plan/cancel. Reason is optional and stored for
 * audit; the tenant is derived from the JWT.
 */
export class CancelPlanDto {
  @ApiPropertyOptional({ description: 'Optional cancellation reason' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}
