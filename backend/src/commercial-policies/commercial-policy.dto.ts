import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';
import { LIFECYCLE_RETAINED_PATHS } from '../tenancy-lifecycle/lifecycle-boundary.helper';

/** The column range; not a business limit. */
const INT4_MAX = 2147483647;

class CommercialPolicyDraftDto {
  @ApiProperty({ minLength: 1, maxLength: 128 })
  @IsString()
  @Length(1, 128)
  intent_id!: string;

  @ApiProperty({ minLength: 3, maxLength: 500 })
  @IsString()
  @Length(3, 500)
  reason!: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsISO8601({ strict: true })
  effective_from?: string;
}

// No DTO names a tenant: the scope is the signed-in principal's (INV-AUTHZ-564).
export class CancellationPolicyDraftDto extends CommercialPolicyDraftDto {
  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsISO8601({ strict: true })
  valid_to?: string;

  @ApiProperty({ minimum: 0 })
  @IsInt()
  @Min(0)
  @Max(INT4_MAX)
  notice_period_days!: number;

  @ApiProperty({ minimum: 0 })
  @IsInt()
  @Min(0)
  @Max(INT4_MAX)
  appeal_period_days!: number;

  @ApiProperty({ minimum: 0 })
  @IsInt()
  @Min(0)
  @Max(INT4_MAX)
  reactivation_window_days!: number;

  @ApiProperty({
    enum: LIFECYCLE_RETAINED_PATHS,
    isArray: true,
    maxItems: LIFECYCLE_RETAINED_PATHS.length,
  })
  @IsArray()
  @ArrayMaxSize(LIFECYCLE_RETAINED_PATHS.length)
  @ArrayUnique()
  @IsIn(LIFECYCLE_RETAINED_PATHS, { each: true })
  retained_paths!: string[];

  @ApiProperty({ minLength: 1, maxLength: 200 })
  @IsString()
  @Length(1, 200)
  source_ref!: string;
}

export class SubscriptionPolicyDraftDto extends CommercialPolicyDraftDto {
  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(INT4_MAX)
  grace_period_hours?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(INT4_MAX)
  notice_hours?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(INT4_MAX)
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

  @ApiProperty()
  @IsBoolean()
  allows_immediate_cancel!: boolean;

  @ApiProperty({ type: [String], maxItems: 50 })
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @Length(1, 100, { each: true })
  minimum_rights!: string[];
}

export class CommercialPolicyPublishDto {
  @ApiProperty({ minLength: 1, maxLength: 128 })
  @IsString()
  @Length(1, 128)
  intent_id!: string;
}

export class CommercialPolicyListDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}
