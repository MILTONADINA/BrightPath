import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

const LOCAL_DATE = /^\d{4}-\d{2}-\d{2}$/;

export class CalendarTermDto {
  @ApiProperty({ description: 'Term number within the calendar', minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(20)
  term_no!: number;

  @ApiProperty({ description: 'Term label', maxLength: 120 })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  label!: string;

  @ApiProperty({
    description: 'Local start date (YYYY-MM-DD)',
    example: '2026-01-12',
  })
  @Matches(LOCAL_DATE)
  starts_on!: string;

  @ApiProperty({
    description: 'Local end date (YYYY-MM-DD)',
    example: '2026-04-03',
  })
  @Matches(LOCAL_DATE)
  ends_on!: string;
}

/** Create a calendar draft (a new version of the school year calendar). */
export class CreateCalendarDraftDto {
  @ApiProperty({
    description: 'Client intent id; a retry with the same id is idempotent',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'School (organization) the calendar belongs to',
    format: 'uuid',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    description: 'Academic year the calendar covers',
    format: 'uuid',
  })
  @IsUUID()
  academic_year_id!: string;

  @ApiProperty({ type: [CalendarTermDto], minItems: 1, maxItems: 20 })
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => CalendarTermDto)
  terms!: CalendarTermDto[];
}

/** Publish a calendar draft; the previous published calendar is superseded. */
export class PublishCalendarDto {
  @ApiProperty({ description: 'Client intent id', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'School (organization) the calendar belongs to',
    format: 'uuid',
  })
  @IsUUID()
  organization_id!: string;
}

/** Paginated list of calendar versions for one school year (max 100 per page). */
export class ListCalendarVersionsQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  academic_year_id!: string;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 50, minimum: 1, maximum: 100 })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 50;
}
