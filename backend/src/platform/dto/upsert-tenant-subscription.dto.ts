import { IsOptional, IsUUID, IsIn } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

const SUBSCRIPTION_STATUSES = [
  'active',
  'trial',
  'trialing',
  'past_due',
  'suspended',
  'cancelled',
  'expired',
];

export class UpsertTenantSubscriptionDto {
  @ApiProperty({ description: 'Subscription plan ID', format: 'uuid' })
  @IsUUID()
  plan_id!: string;

  @ApiPropertyOptional({
    description: 'Subscription status',
    enum: SUBSCRIPTION_STATUSES,
  })
  @IsOptional()
  @IsIn(SUBSCRIPTION_STATUSES)
  status?: string;
}
