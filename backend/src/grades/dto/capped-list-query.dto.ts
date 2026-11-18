import { ApiPropertyOptional, IntersectionType } from '@nestjs/swagger';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { queryInt } from '../../common/dto/query-int.transform';
import { TermFilterQueryDto } from './term-filter-query.dto';

/**
 * Keyset window for capped grades lists (INV-TRUTH-022). The default and the
 * ceiling are both 100, matching the runtime page window in
 * grades-capped-list.helper.ts (the shared PaginationQueryDto default of 25
 * would document a different page size than the server serves).
 */
export class CappedListQueryDto {
  @ApiPropertyOptional({
    description: 'Items per page (max 100)',
    type: 'integer',
    default: 100,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => queryInt(value))
  limit?: number;

  @ApiPropertyOptional({
    maxLength: 2048,
    description:
      'Cursor for the next page (opaque string from the previous meta.nextCursor)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  after?: string;
}

/** Assessment list filters plus the keyset window. */
export class GradesAssessmentsQueryDto extends CappedListQueryDto {
  @ApiPropertyOptional({ description: 'Filter by academic term' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  termId?: string;

  @ApiPropertyOptional({ description: 'Filter by class section' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  classId?: string;

  @ApiPropertyOptional({ description: 'Filter by subject' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  subjectId?: string;
}

/** Enrollment term filter plus the keyset window. */
export class GradesEnrollmentsQueryDto extends IntersectionType(
  TermFilterQueryDto,
  CappedListQueryDto,
) {}
