import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

/** Plan-based invite/import throttling configuration. */
export class RateLimitConfigDto {
  @ApiProperty({ description: 'Max invites per rolling hour' })
  @IsInt()
  @Min(0)
  @Max(1000000)
  maxInvitesPerHour!: number;

  @ApiProperty({ description: 'Max invites per rolling day' })
  @IsInt()
  @Min(0)
  @Max(1000000)
  maxInvitesPerDay!: number;

  @ApiProperty({ description: 'Max rows in a single bulk invite' })
  @IsInt()
  @Min(0)
  @Max(1000000)
  maxBulkInviteSize!: number;
}

/** Request to check whether a bulk invite/import is within rate limits. */
export class RateLimitCheckDto {
  /** Accepted for compatibility but IGNORED — tenant resolved from JWT. */
  @ApiPropertyOptional({ description: 'Ignored — tenant resolved from JWT' })
  @IsOptional()
  @IsUUID()
  tenantId?: string;

  @ApiProperty({ description: 'Number of invites the caller wants to send' })
  @IsInt()
  @Min(0)
  @Max(1000000)
  requestedCount!: number;

  @ApiPropertyOptional({
    description: 'Client-supplied config override',
    type: RateLimitConfigDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => RateLimitConfigDto)
  config?: RateLimitConfigDto;
}
