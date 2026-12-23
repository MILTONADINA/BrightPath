import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  Matches,
  Max,
  Min,
} from 'class-validator';

/** configured_session_id grammar, as enforced by the database CHECK constraint. */
export const CONFIGURED_SESSION_ID_PATTERN = /^[a-z][a-z0-9_-]{0,63}$/;
/** Local calendar date, YYYY-MM-DD (never a timestamp, so no UTC shift). */
export const SESSION_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export class OpenConfiguredSessionDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; replays return the same aggregate',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'classes.id of the cohort' })
  @IsUUID()
  cohort_id!: string;

  @ApiProperty({ example: '2026-11-10', pattern: SESSION_DATE_PATTERN.source })
  @Matches(SESSION_DATE_PATTERN)
  session_date!: string;

  @ApiProperty({
    example: 'morning',
    pattern: CONFIGURED_SESSION_ID_PATTERN.source,
    description: 'Must be a configured_session_id of the published policy',
  })
  @Matches(CONFIGURED_SESSION_ID_PATTERN)
  configured_session_id!: string;
}

export class ConfiguredSessionsQueryDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Cohort whose sessions are listed',
  })
  @IsUUID()
  cohort_id!: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Exclusive cursor: last id of the previous page',
  })
  @IsOptional()
  @IsUUID()
  after?: string;
}

export class ConfiguredRosterQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Exclusive cursor: last learner_id of the previous page',
  })
  @IsOptional()
  @IsUUID()
  after?: string;
}

export class ConfiguredSessionViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) cohort_id!: string;
  @ApiProperty({ example: '2026-11-10' }) session_date!: string;
  @ApiProperty() configured_session_id!: string;
  @ApiProperty({ format: 'uuid' }) policy_version_id!: string;
  @ApiProperty({ example: 1 }) roster_version!: number;
  @ApiProperty({ enum: ['open', 'committed'] })
  @IsIn(['open', 'committed'])
  status!: string;
  @ApiProperty({ format: 'date-time' }) opened_at!: string;
}

export class ConfiguredRosterEntryDto {
  @ApiProperty({ format: 'uuid' }) learner_id!: string;
  @ApiProperty({ enum: ['UNMARKED', 'PRESENT', 'ABSENT', 'EXCUSED'] })
  status!: string;
}

export class PageMetaDto {
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ nullable: true, type: String }) nextCursor!: string | null;
}

export class ConfiguredSessionPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) paging_mode!: 'LIVE_KEYSET';
  @ApiProperty({ type: [ConfiguredSessionViewDto] })
  data!: ConfiguredSessionViewDto[];
  @ApiProperty({ type: PageMetaDto }) meta!: PageMetaDto;
}

export class ConfiguredRosterPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) paging_mode!: 'LIVE_KEYSET';
  @ApiProperty({ type: [ConfiguredRosterEntryDto] })
  data!: ConfiguredRosterEntryDto[];
  @ApiProperty({ type: PageMetaDto }) meta!: PageMetaDto;
}
