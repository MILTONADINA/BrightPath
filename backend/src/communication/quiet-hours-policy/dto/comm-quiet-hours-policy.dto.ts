import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { CommKeysetQueryDto } from '../../audiences/comm-keyset';
import { MINUTES_PER_DAY } from '../../cross-cutting/comm-quiet-hours.helper';

export const COMM_QUIET_HOURS_CHANNELS = [
  'sms',
  'email',
  'push',
  'in_app',
] as const;
export const COMM_QUIET_HOURS_WINDOWS = ['none', 'daily'] as const;

export class DraftCommQuietHoursDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ enum: COMM_QUIET_HOURS_CHANNELS })
  @IsIn(COMM_QUIET_HOURS_CHANNELS)
  channel!: (typeof COMM_QUIET_HOURS_CHANNELS)[number];

  @ApiProperty({ enum: COMM_QUIET_HOURS_WINDOWS })
  @IsIn(COMM_QUIET_HOURS_WINDOWS)
  window_kind!: (typeof COMM_QUIET_HOURS_WINDOWS)[number];

  @ApiPropertyOptional({ minimum: 0, maximum: MINUTES_PER_DAY - 1 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MINUTES_PER_DAY - 1)
  start_minute?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: MINUTES_PER_DAY - 1 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MINUTES_PER_DAY - 1)
  end_minute?: number;

  @ApiProperty({ description: 'IANA time zone', maxLength: 100 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  timezone!: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  effective_from!: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsISO8601({ strict: true })
  effective_to?: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  reason!: string;
}

export class SignCommQuietHoursDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  reason!: string;
}

export class CommQuietHoursListQueryDto extends CommKeysetQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

class CommQuietHoursValuesDto {
  @ApiProperty() id!: string;
  @ApiProperty() organization_id!: string;
  @ApiProperty() channel!: string;
  @ApiProperty() version!: number;
  @ApiProperty() window_kind!: string;
  @ApiProperty({ nullable: true, type: Number }) start_minute!: number | null;
  @ApiProperty({ nullable: true, type: Number }) end_minute!: number | null;
  @ApiProperty() timezone!: string;
  @ApiProperty() effective_from!: Date;
  @ApiProperty({ nullable: true, type: Date }) effective_to!: Date | null;
  @ApiProperty() created_at!: Date;
}

export class CommQuietHoursDraftResponseDto extends CommQuietHoursValuesDto {
  @ApiProperty() drafted_by!: string;
  @ApiProperty() reason!: string;
}

export class CommQuietHoursPolicyResponseDto extends CommQuietHoursValuesDto {
  @ApiProperty({ nullable: true, type: String }) draft_id!: string | null;
  @ApiProperty() signed_off_by!: string;
  @ApiProperty() signed_off_at!: Date;
  @ApiProperty({ nullable: true, type: String }) sign_reason!: string | null;
  @ApiProperty({ description: 'True for the version the worker applies now' })
  in_force!: boolean;
}

export class CommQuietHoursDraftPageDto {
  @ApiProperty({ type: [CommQuietHoursDraftResponseDto] })
  items!: CommQuietHoursDraftResponseDto[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty() has_more!: boolean;
  @ApiProperty({ nullable: true, type: String }) next_cursor!: string | null;
}

export class CommQuietHoursPolicyPageDto {
  @ApiProperty({ type: [CommQuietHoursPolicyResponseDto] })
  items!: CommQuietHoursPolicyResponseDto[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty() has_more!: boolean;
  @ApiProperty({ nullable: true, type: String }) next_cursor!: string | null;
}
