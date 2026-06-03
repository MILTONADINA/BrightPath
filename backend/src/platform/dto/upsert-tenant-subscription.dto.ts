import { IsString, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UpsertTenantSubscriptionDto {
  @ApiProperty({ description: 'Subscription plan ID' })
  @IsString()
  plan_id!: string;

  @ApiPropertyOptional({ description: 'Subscription status' })
  @IsOptional()
  @IsString()
  status?: string;
}
