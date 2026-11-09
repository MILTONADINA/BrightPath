import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsInt,
  Min,
  Max,
  IsString,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { queryInt } from './query-int.transform';

/**
 * Cursor-only list query (INV-TRUTH-022): page size at most 100 and an opaque
 * continuation cursor. Use for lists that have no sort or offset semantics.
 */
export class CursorListQueryDto {
  @ApiPropertyOptional({
    description:
      'Page size (max 100); the endpoint default applies when omitted',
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

  @ApiPropertyOptional({
    description: 'Opaque cursor from the previous response (nextCursor)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  after?: string;
}
