import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Query of the caller's notification list (features/feature-09 NI-3): cursor
 * paging only. There is no page number, so one is refused rather than accepted
 * and ignored (INV-VERIFY-202).
 *
 * `before` and `sort` stay because the released contract publishes them. The
 * list has never applied either one; their bounds are the shared ones.
 */
export class NotificationInboxQueryDto {
  @ApiPropertyOptional({
    description: 'Number of items per page',
    type: 'integer',
    minimum: 1,
    maximum: 100,
    default: 25,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim() !== '' ? Number(value) : value,
  )
  limit?: number;

  @ApiPropertyOptional({
    description: 'Cursor for forward pagination',
    maxLength: 2048,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  after?: string;

  @ApiPropertyOptional({
    description: 'Cursor for backward pagination',
    maxLength: 2048,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  before?: string;

  @ApiPropertyOptional({
    description: 'Sort field and direction (e.g., created_at:desc)',
    example: 'created_at:desc',
  })
  @IsOptional()
  @Matches(/^[a-z_]+:(asc|desc)$/, {
    message: 'Sort must be in format field_name:asc or field_name:desc',
  })
  sort?: string;

  @ApiPropertyOptional({
    description: 'Filter to unread only',
    example: 'true',
    maxLength: 5,
  })
  @IsOptional()
  @IsString()
  @MaxLength(5)
  unreadOnly?: string;
}
