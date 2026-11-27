import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Keyset list request (FR-002): one school, 1..100 rows, opaque cursor. */
export class LocalePolicyListQueryDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Target school (ADR-006 leaf); checked against your scope',
  })
  @IsUUID('4')
  organization_id!: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Cursor: the last id of the previous page',
  })
  @IsOptional()
  @IsUUID('4')
  after?: string;
}

/** The target school of a read by id, checked against your scope. */
export class LocalePolicySchoolQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  organization_id!: string;
}

export class LocalePolicyPageMetaDto {
  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  nextCursor!: string | null;

  @ApiProperty({
    description: 'True when this page is the last page (declared completeness)',
  })
  complete!: boolean;
}

/** Base of every effectful request body: the client-generated intent id (FR-003). */
export class LocalePolicyIntentDto {
  @ApiProperty({
    minLength: 8,
    maxLength: 128,
    pattern: '^[A-Za-z0-9_-]{8,128}$',
  })
  @IsString()
  @MaxLength(128)
  @Matches(/^[A-Za-z0-9_-]{8,128}$/)
  intent_id!: string;
}

export const DEFAULT_PAGE_SIZE = 25;

/** Keyset page: fetch limit+1 ordered by id, report the next cursor and completeness. */
export function toPage<T extends { id: string }>(
  rows: T[],
  limit: number,
): { data: T[]; meta: { nextCursor: string | null; complete: boolean } } {
  const data = rows.slice(0, limit);
  const complete = rows.length <= limit;
  return {
    data,
    meta: { nextCursor: complete ? null : data[data.length - 1].id, complete },
  };
}
