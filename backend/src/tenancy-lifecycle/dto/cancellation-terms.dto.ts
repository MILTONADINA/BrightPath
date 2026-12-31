import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayUnique,
  IsArray,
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
  MinLength,
} from 'class-validator';
import { LIFECYCLE_RETAINED_PATHS } from '../lifecycle-boundary.helper';

/** Sanity bounds only; every value is entered by a person, none defaults. */
export const TERMS_MAX_PERIOD_DAYS = 365;
export const TERMS_MAX_WINDOW_DAYS = 3650;

export class CancellationTermsDraftDto {
  @ApiProperty()
  @Matches(/^[A-Za-z0-9._:-]{1,128}$/)
  intent_id!: string;

  @ApiProperty({ minimum: 0, maximum: TERMS_MAX_PERIOD_DAYS })
  @IsInt()
  @Min(0)
  @Max(TERMS_MAX_PERIOD_DAYS)
  notice_period_days!: number;

  @ApiProperty({ minimum: 0, maximum: TERMS_MAX_PERIOD_DAYS })
  @IsInt()
  @Min(0)
  @Max(TERMS_MAX_PERIOD_DAYS)
  appeal_period_days!: number;

  @ApiProperty({
    minimum: 0,
    maximum: TERMS_MAX_WINDOW_DAYS,
    description: 'PROVISIONAL: the export and reactivation window',
  })
  @IsInt()
  @Min(0)
  @Max(TERMS_MAX_WINDOW_DAYS)
  reactivation_window_days!: number;

  @ApiProperty({ enum: LIFECYCLE_RETAINED_PATHS, isArray: true })
  @IsArray()
  @ArrayUnique()
  @IsIn(LIFECYCLE_RETAINED_PATHS, { each: true })
  retained_paths!: string[];

  @ApiProperty({ minLength: 3, maxLength: 200 })
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  source_ref!: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  effective_from!: string;
}

export class CancellationTermsPublishDto {
  @ApiProperty({ minimum: 1, description: 'The version the publisher read' })
  @IsInt()
  @Min(1)
  reviewed_version!: number;
}

export class CancellationTermsPageQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class CancellationTermsSchoolDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
}

export class CancellationTermsSchoolPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [CancellationTermsSchoolDto] })
  items!: CancellationTermsSchoolDto[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}

export class CancellationTermsVersionDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() version!: number;
  @ApiProperty() state!: string;
  @ApiProperty() notice_period_days!: number;
  @ApiProperty() appeal_period_days!: number;
  @ApiProperty() reactivation_window_days!: number;
  @ApiProperty({ type: [String] }) retained_paths!: string[];
  @ApiProperty() source_ref!: string;
  @ApiProperty({ format: 'date-time' }) valid_from!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  valid_to!: Date | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  drafted_by!: string | null;
}

export class CancellationTermsVersionPageDto {
  @ApiProperty({ type: [CancellationTermsVersionDto] })
  items!: CancellationTermsVersionDto[];
}
