import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsUUID } from 'class-validator';

/**
 * Body for POST /owner/billing/generate-invoice — generates a draft
 * subscription invoice for a single active plan instance over an explicit
 * billing period. `planInstanceId` is validated against the caller's tenant in
 * the service (Prisma bypasses RLS); the owner tenant always comes from the JWT.
 */
export class GenerateInvoiceDto {
  @ApiProperty({ description: 'Plan instance to bill (must be in the tenant)' })
  @IsUUID()
  planInstanceId!: string;

  @ApiProperty({ description: 'Billing period start (ISO date)' })
  @IsDateString()
  billingPeriodStart!: string;

  @ApiProperty({ description: 'Billing period end (ISO date)' })
  @IsDateString()
  billingPeriodEnd!: string;
}
