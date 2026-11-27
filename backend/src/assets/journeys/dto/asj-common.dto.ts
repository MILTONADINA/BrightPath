import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

/** Exact decimal quantity, up to 6 places (numeric(18,6)). */
export const QUANTITY_PATTERN = /^(?:0|[1-9]\d{0,11})(?:\.\d{1,6})?$/;
/** Exact decimal money amount, up to 4 places (numeric(18,4)). */
export const MONEY_PATTERN = /^(?:0|[1-9]\d{0,13})(?:\.\d{1,4})?$/;

/** Every journey mutation names its school leaf and a stable intent id. */
export class AssetJourneyIntentDto {
  @ApiProperty({ format: 'uuid', description: 'School-leaf organization id' })
  @IsUUID()
  organizationId!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Stable intent id; a retry reuses it',
  })
  @IsUUID()
  intent_id!: string;
}

export class AssetJourneyPageQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organizationId!: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid', description: 'Keyset cursor' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}
