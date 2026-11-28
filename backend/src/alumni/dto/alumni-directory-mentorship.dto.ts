import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { DIRECTORY_PURPOSES } from '../../common/graph-alumni-directory-mentorship-policy-helper';
import type { DirectoryPurpose } from '../../common/graph-alumni-directory-mentorship-policy-helper';

/** Max values per filter field (feature 45, Abuse controls). */
export const ALUMNI_DIRECTORY_MAX_VALUES_PER_FILTER = 20;

/** Accept `a,b` or repeated `?x=a&x=b`; always an array of trimmed strings. */
const toList = ({ value }: { value: unknown }): unknown => {
  if (value === undefined || value === null || value === '') return undefined;
  // Only text is split and trimmed; any other value (a nested `?x[k]=v`
  // object) is kept as-is so @IsString rejects it.
  const raw: unknown[] = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(',')
      : [value];
  return raw
    .map((v) => (typeof v === 'string' ? v.trim() : v))
    .filter((v) => v !== '');
};

function listFilter(description: string) {
  return function decorate(target: object, key: string) {
    ApiPropertyOptional({
      type: [String],
      maxItems: ALUMNI_DIRECTORY_MAX_VALUES_PER_FILTER,
      description,
    })(target, key);
    IsOptional()(target, key);
    Transform(toList)(target, key);
    IsArray()(target, key);
    ArrayMaxSize(ALUMNI_DIRECTORY_MAX_VALUES_PER_FILTER)(target, key);
    IsString({ each: true })(target, key);
    MaxLength(120, { each: true })(target, key);
  };
}

/**
 * GET /alumni/directory and /alumni/directory/count (FR-001, FR-004). Only the
 * six declared filter fields exist; any other query key is rejected with 400 by
 * the global forbidNonWhitelisted pipe. Contact points are not filterable.
 */
export class AlumniDirectorySearchQueryDto {
  @ApiPropertyOptional({ enum: DIRECTORY_PURPOSES, default: 'DIRECTORY' })
  @IsOptional()
  @IsIn(DIRECTORY_PURPOSES)
  purpose?: DirectoryPurpose;

  @listFilter('Graduation years (exact)')
  graduationYear?: string[];

  @listFilter('Programmes (exact, case-insensitive)')
  programme?: string[];

  @listFilter('Industries (exact, case-insensitive)')
  industry?: string[];

  @listFilter('Employers (exact, case-insensitive)')
  employer?: string[];

  @listFilter('ISO country codes')
  locationCountry?: string[];

  @listFilter('Mentorship availability (AVAILABLE)')
  mentorshipAvailability?: string[];

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: 'Opaque keyset cursor' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  after?: string;
}

export class AlumniDirectoryLookupParamsDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  profileId!: string;
}

export class AlumniDirectoryLookupQueryDto {
  @ApiPropertyOptional({ enum: DIRECTORY_PURPOSES, default: 'DIRECTORY' })
  @IsOptional()
  @IsIn(DIRECTORY_PURPOSES)
  purpose?: DirectoryPurpose;
}

export class AlumniDirectoryExportDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional({ enum: DIRECTORY_PURPOSES, default: 'DIRECTORY' })
  @IsOptional()
  @IsIn(DIRECTORY_PURPOSES)
  purpose?: DirectoryPurpose;
}

export class AlumniDirectoryEntryDto {
  @ApiProperty({ format: 'uuid' })
  profileId!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'string', nullable: true },
    description: 'Only fields published to the caller audience and purpose',
  })
  fields!: Record<string, string | null>;
}

export class AlumniDirectoryPageDto {
  @ApiProperty({ type: [AlumniDirectoryEntryDto] })
  data!: AlumniDirectoryEntryDto[];

  @ApiProperty({
    description: 'False whenever the disclosure policy suppresses the result',
  })
  disclosed!: boolean;

  @ApiPropertyOptional({ nullable: true, type: String })
  nextCursor!: string | null;
}

export class AlumniDirectoryCountDto {
  @ApiProperty()
  disclosed!: boolean;

  @ApiPropertyOptional({ nullable: true, type: Number })
  count!: number | null;
}
