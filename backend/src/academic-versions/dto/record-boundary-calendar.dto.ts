import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { IsCalendarDate } from '../../attendance/dto/is-calendar-date.validator';
import {
  LEGACY_TERMS,
  LegacyTerms,
} from '../academic-calendar-derived-terms.helper';

export class RecordBoundaryCalendarTermDto {
  @ApiProperty({ minimum: 1, maximum: 12 })
  @IsInt()
  @Min(1)
  @Max(12)
  term_no!: number;

  @ApiProperty({ maxLength: 120 })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  label!: string;

  @ApiProperty({
    example: '2027-01-06',
    description: 'School-local calendar day',
  })
  @IsCalendarDate()
  starts_on!: string;

  @ApiProperty({
    example: '2027-04-02',
    description: 'School-local calendar day',
  })
  @IsCalendarDate()
  ends_on!: string;
}

/** Draft one calendar version for an academic year (FR-003, FR-004). */
export class RecordBoundaryCalendarDraftDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay returns the same draft',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  academic_year_id!: string;

  @ApiProperty({ type: [RecordBoundaryCalendarTermDto] })
  @IsArray()
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => RecordBoundaryCalendarTermDto)
  terms!: RecordBoundaryCalendarTermDto[];
}

/** Deliberate publication of a validated draft (FR-004). */
export class RecordBoundaryCalendarPublishDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay returns the same version',
  })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'The published version the editor reviewed and is superseding. Omit only when the year has no published calendar; a mismatch is a stale edit (409).',
  })
  @IsOptional()
  @IsUUID()
  supersedes_version_id?: string;
}

export class RecordBoundaryCalendarListQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  academic_year_id!: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    maximum: 2147483647,
    minimum: 1,
    description: 'Return versions below this version number',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  before_version_no?: number;
}

export class RecordBoundaryCalendarTermViewDto {
  @ApiProperty() term_no!: number;
  @ApiProperty() label!: string;
  @ApiProperty() starts_on!: string;
  @ApiProperty() ends_on!: string;
}

export class RecordBoundaryCalendarViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) academic_year_id!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty({ enum: ['draft', 'published', 'superseded'] }) status!: string;
  @ApiPropertyOptional({ type: String, nullable: true }) published_at!:
    string | null;
  @ApiProperty({ type: [RecordBoundaryCalendarTermViewDto] })
  terms!: RecordBoundaryCalendarTermViewDto[];
  @ApiPropertyOptional({
    enum: LEGACY_TERMS,
    description:
      'Publish responses only: whether the term rows that journeys read were written. Only a standalone school has them written; other tenants keep their hand-entered terms.',
  })
  legacy_terms?: LegacyTerms;
}
