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
  ValidateIf,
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

export class CancellationPolicyDraftDto extends CommercialPolicyDraftDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  tenant_id!: string;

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

  @ApiProperty({ enum: LIFECYCLE_RETAINED_PATHS, isArray: true })
  @IsArray()
  @ArrayUnique()
  @IsIn(LIFECYCLE_RETAINED_PATHS, { each: true })
  retained_paths!: string[];

  @ApiProperty({ minLength: 1, maxLength: 200 })
  @IsString()
  @Length(1, 200)
  source_ref!: string;
}

export class SubscriptionPolicyDraftDto extends CommercialPolicyDraftDto {
  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description: 'Omit for the platform default.',
  })
  @IsOptional()
  @IsUUID()
  tenant_id?: string | null;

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
  @ApiProperty({
    format: 'uuid',
    nullable: true,
    description: "The draft's tenant; null for the platform default.",
  })
  @ValidateIf((dto: CommercialPolicyPublishDto) => dto.tenant_id !== null)
  @IsUUID()
  tenant_id!: string | null;

  @ApiProperty({ minLength: 1, maxLength: 128 })
  @IsString()
  @Length(1, 128)
  intent_id!: string;
}

export class CommercialPolicyListDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  tenant_id?: string;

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
