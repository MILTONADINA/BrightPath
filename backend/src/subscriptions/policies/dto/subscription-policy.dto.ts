import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const MAX_HOURS = 8760;

export class SubscriptionPolicyDraftDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Omitted: the platform default',
  })
  @IsOptional()
  @IsUUID()
  tenant_id?: string;

  @ApiPropertyOptional({ minimum: 0, maximum: MAX_HOURS })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_HOURS)
  grace_period_hours?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: MAX_HOURS })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_HOURS)
  notice_hours?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: MAX_HOURS })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_HOURS)
  appeal_window_hours?: number;

  @ApiProperty({ minimum: 0, maximum: 3600 })
  @IsInt()
  @Min(0)
  @Max(3600)
  skew_tolerance_seconds!: number;

  @ApiPropertyOptional({ enum: ['extend_grace', 'retain_access'] })
  @IsOptional()
  @IsIn(['extend_grace', 'retain_access'])
  outage_rule?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  allows_immediate_cancel?: boolean;

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  minimum_rights!: string[];

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  effective_at!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

export class SubscriptionPolicyListQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

/** One keyset page of drafts or published versions (max 100). */
export class SubscriptionPolicyPageDto {
  @ApiProperty({
    type: 'array',
    items: { type: 'object', additionalProperties: true },
    maxItems: 100,
  })
  items!: object[];

  @ApiProperty({ type: String, nullable: true })
  next_cursor!: string | null;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}
