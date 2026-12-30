import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional, IsUUID } from 'class-validator';
import { LibraryCursorListQueryDto } from './library-cursor-list.dto';

/**
 * FR-006 read-route query DTOs. Every one extends the FR-002 cursor contract
 * (limit 1..100, default 25, opaque bounded cursor); the application pipe runs
 * with whitelist and forbidNonWhitelisted, so an unknown filter is a 400.
 */
export class LibraryLossListQueryDto extends LibraryCursorListQueryDto {
  @ApiPropertyOptional({
    description: 'Only losses of this copy',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  copy_id?: string;
}

export const LIBRARY_APPEAL_STATUSES = ['open', 'upheld', 'reversed'] as const;

export class LibraryFineAppealListQueryDto extends LibraryCursorListQueryDto {
  @ApiPropertyOptional({ enum: LIBRARY_APPEAL_STATUSES })
  @IsOptional()
  @IsIn(LIBRARY_APPEAL_STATUSES)
  status?: (typeof LIBRARY_APPEAL_STATUSES)[number];
}

export const LIBRARY_ALLOCATION_STATUSES = [
  'active',
  'cancelled',
  'expired',
] as const;

export class LibraryAllocationListQueryDto extends LibraryCursorListQueryDto {
  @ApiPropertyOptional({ enum: LIBRARY_ALLOCATION_STATUSES })
  @IsOptional()
  @IsIn(LIBRARY_ALLOCATION_STATUSES)
  status?: (typeof LIBRARY_ALLOCATION_STATUSES)[number];

  @ApiPropertyOptional({ description: 'Only this copy', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  copy_id?: string;

  @ApiPropertyOptional({ description: 'Only this licence', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  licence_id?: string;
}

/** Turns the query-string 'true'/'false' into a boolean; anything else stays as is. */
function queryBoolean({ value }: { value: unknown }): unknown {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
}

export class LibraryDeskLoanListQueryDto extends LibraryCursorListQueryDto {
  @ApiPropertyOptional({
    description: 'Only loans of this copy',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  copy_id?: string;

  @ApiPropertyOptional({
    description:
      'true: only loans not yet returned; false: only returned loans',
    type: Boolean,
  })
  @IsOptional()
  @Transform(queryBoolean)
  @IsBoolean()
  open?: boolean;
}
