import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { queryInt } from '../../common/dto/query-int.transform';
import { PAGE_WINDOW_MAX_PAGE } from '../../common/dto/page-window.dto';

/**
 * The complete query contract of GET grades/student/:studentId/detailed.
 * INV-CONTRACT-009: every key the operation publishes is whitelisted here, so
 * the global pipe validates it and still rejects any unknown key. No defaults:
 * an absent page keeps the cursor mode, an absent limit keeps the helper's
 * 100-row page.
 */
export class StudentGradesDetailedQueryDto {
  @ApiPropertyOptional({ description: 'Filter by term', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  termId?: string;

  @ApiPropertyOptional({
    description: 'Only learner-visible (published) grades',
    enum: ['true', 'false'],
  })
  @IsOptional()
  @IsIn(['true', 'false'])
  learnerOnly?: 'true' | 'false';

  @ApiPropertyOptional({
    description: 'Page number (1-based) for offset pagination',
    type: 'integer',
    minimum: 1,
    maximum: PAGE_WINDOW_MAX_PAGE,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(PAGE_WINDOW_MAX_PAGE)
  @Transform(({ value }) => queryInt(value))
  page?: number;

  @ApiPropertyOptional({
    description: 'Number of grades per page',
    type: 'integer',
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => queryInt(value))
  limit?: number;
}
