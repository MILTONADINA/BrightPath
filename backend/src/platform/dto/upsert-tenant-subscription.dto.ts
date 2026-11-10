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
    description: 'Subscription status. Activation ("active") requires terms.',
    enum: SUBSCRIPTION_STATUSES,
  })
  @IsOptional()
  @IsIn(SUBSCRIPTION_STATUSES)
  status?: string;

  // feature-36 FR-006 / O-36-1: activation ("active", the default) is refused
  // unless it references an approved basis: a zero-cost controlled-release
  // agreement, or an approved offer with a conclusive collection outcome (the
  // latter is not yet modelled, so it is refused).
  @ApiPropertyOptional({
    description:
      'Approved manual no-charge controlled-release agreement for this tenant (O-36-1).',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  zero_cost_agreement_id?: string;

  @ApiPropertyOptional({
    description:
      'Approved commercial offer (FR-006); requires collection evidence.',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  offer_id?: string;
}
