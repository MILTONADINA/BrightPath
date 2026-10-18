import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PLATFORM_EXACT_MONEY } from './platform-metrics-response.dto';

export class PlatformPlanPricingResponseDto {
  @ApiProperty(PLATFORM_EXACT_MONEY)
  monthly!: string;

  @ApiProperty(PLATFORM_EXACT_MONEY)
  annual!: string;
}

export class PlatformPlanResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty()
  tier!: string;

  @ApiProperty({ example: 'active' })
  status!: string;

  @ApiProperty({ type: Number, minimum: 1 })
  version!: number;

  @ApiProperty({ type: PlatformPlanPricingResponseDto })
  pricing!: PlatformPlanPricingResponseDto;

  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'boolean' },
  })
  features!: Record<string, boolean>;

  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'integer', minimum: 0 },
  })
  parameters!: Record<string, number>;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updated_at!: string;
}

export class PlatformSubscriptionPlanCatalogResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty(PLATFORM_EXACT_MONEY)
  price!: string;

  @ApiProperty({ example: 'monthly' })
  billing_period!: string;

  @ApiProperty()
  is_active!: boolean;
}

export class PlatformSubscriptionPlanMutationResponseDto {
  @ApiProperty()
  success!: boolean;

  @ApiPropertyOptional({ format: 'uuid' })
  id?: string;

  @ApiPropertyOptional()
  message?: string;
}
