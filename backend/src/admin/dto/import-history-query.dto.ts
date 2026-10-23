import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Transform } from 'class-transformer';

/**
 * GET /admin/import-history keyset paging (API_DESIGN_SPEC section 1,
 * INV-CONTRACT-035). `audit_logs` is live append-only data, so this is a
 * LIVE_KEYSET list: only `limit` and `after` exist. `page`, `before` and
 * `sort` are deliberately absent, so the global forbidNonWhitelisted pipe
 * rejects them with a 400 instead of silently ignoring them.
 */
export class ImportHistoryQueryDto {
  @ApiPropertyOptional({
    description: 'Number of items per page',
    default: 25,
    minimum: 1,
    maximum: 100,
    type: 'integer',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  // Strict: only a plain digit string is coerced. `parseInt` accepted `5abc`
  // and `1.9` as 5 and 1; anything else stays a string and fails @IsInt (400).
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value,
  )
  limit?: number = 25;

  @ApiPropertyOptional({
    description:
      'Opaque forward cursor: `meta.nextCursor` from the previous response',
    maxLength: 2048,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  after?: string;
}
