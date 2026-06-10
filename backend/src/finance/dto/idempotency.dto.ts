import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Client-driven idempotency for the subscription-billing flow. tenant_id is
 * accepted in the body for backward-compat but is IGNORED — the effective
 * tenant is always derived from the caller's JWT.
 */
export class IdempotencyCheckDto {
  @ApiProperty({ description: 'Idempotency key (client-generated)' })
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  key!: string;

  @ApiPropertyOptional({ description: 'Deprecated — ignored; tenant from JWT' })
  @IsOptional()
  @IsString()
  tenant_id?: string;
}

export class IdempotencyRecordDto extends IdempotencyCheckDto {
  @ApiPropertyOptional({ description: 'Result payload to memoize' })
  @IsOptional()
  result?: unknown;
}
