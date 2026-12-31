import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  CohortProfilesIntentDto,
  SLUG_PATTERN,
} from './cohort-profiles-common.dto';
import { CohortProfilesControlPageQueryDto } from './cohort-profiles-release.dto';

export const PROFILE_CELL_DIMENSIONS = [
  'country',
  'institution',
  'locale',
  'device',
  'identity',
  'provider',
  'journey',
  'data_owner',
] as const;
export const PROFILE_CELL_STATUSES = [
  'EVIDENCED',
  'UNAVAILABLE',
  'PLANNED',
] as const;
/** The reader's bounded read (PROFILE_CELL_READ_LIMIT) covers a whole set. */
export const PROFILE_CELL_SET_MAX = 500;

export class CohortProfilesCellDto {
  @ApiProperty({ enum: PROFILE_CELL_DIMENSIONS })
  @IsIn(PROFILE_CELL_DIMENSIONS)
  dimension!: (typeof PROFILE_CELL_DIMENSIONS)[number];

  @ApiProperty() @IsString() @Length(1, 64) subject!: string;

  @ApiProperty() @IsString() @Length(1, 128) label!: string;

  @ApiProperty({ enum: PROFILE_CELL_STATUSES })
  @IsIn(PROFILE_CELL_STATUSES)
  status!: (typeof PROFILE_CELL_STATUSES)[number];

  @ApiPropertyOptional({ description: 'Required for an EVIDENCED cell' })
  @ValidateIf(
    (cell: CohortProfilesCellDto) =>
      cell.status === 'EVIDENCED' || cell.evidence_ref !== undefined,
  )
  @IsString()
  @Length(1, 256)
  evidence_ref?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 128)
  owner?: string;
}

export class CohortProfilesCellDraftDto extends CohortProfilesIntentDto {
  @ApiProperty() @IsString() @Matches(SLUG_PATTERN) profile_key!: string;

  @ApiProperty({ description: 'Why this cell set is proposed' })
  @IsString()
  @Matches(/\S/)
  @Length(1, 500)
  reason!: string;

  @ApiProperty({
    type: [CohortProfilesCellDto],
    description: 'The whole cell set of the next version',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(PROFILE_CELL_SET_MAX)
  @ArrayUnique((cell: CohortProfilesCellDto) =>
    JSON.stringify([cell?.dimension, cell?.subject]),
  )
  @ValidateNested({ each: true })
  @Type(() => CohortProfilesCellDto)
  cells!: CohortProfilesCellDto[];
}

export class CohortProfilesCellPublishDto extends CohortProfilesIntentDto {
  @ApiPropertyOptional({
    description: 'ISO 8601 time, now or later; default: publication time',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  effective_from?: string;
}

export class CohortProfilesDraftIdParamDto {
  @ApiProperty() @IsUUID() draftId!: string;
}

export class CohortProfilesCellListQueryDto extends CohortProfilesControlPageQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(SLUG_PATTERN)
  profile_key?: string;
}
