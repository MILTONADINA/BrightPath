import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsISO8601, IsOptional, IsUUID } from 'class-validator';
import { ALLOWED_SYNC_TABLES } from '../sync-helper.service';
import type { ConflictReadableTable } from '../sync-conflict-read.service';

/**
 * PREFLIGHT G3.6 / SECURITY_SPEC 1.4: the keyed sync `:table`/`:id` path
 * params are validated at the boundary by the global pipe, not only inside the
 * services. `table` is one of the closed table lists the services already
 * enforce (typed `string`: the handlers and services still narrow it
 * themselves, as defence in depth) and `id` is a UUID (every keyed table's
 * primary key), so a hostile segment is refused before a guard-admitted
 * handler or Prisma sees it.
 *
 * The `@ApiProperty()` projections stay plain strings: the published path
 * parameter schema is unchanged, so no generated client moves.
 */
export const CONFLICT_READABLE_TABLES: readonly ConflictReadableTable[] = [
  'attendance_records',
  'grades',
];

/** POST /sync/record/:table */
export class SyncTableParamsDto {
  @ApiProperty()
  @IsIn(ALLOWED_SYNC_TABLES)
  table!: string;
}

/** PATCH and DELETE /sync/record/:table/:id */
export class SyncRowParamsDto extends SyncTableParamsDto {
  @ApiProperty()
  @IsUUID('all')
  id!: string;
}

/** DELETE /sync/record/:table/:id */
export class SyncRecordDeleteQueryDto {
  @ApiPropertyOptional({
    format: 'date-time',
    description:
      'Server updated_at the delete was authored against (FR-032). Required to delete an existing record.',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  _base_updated_at?: string;
}

/** GET /sync/conflicts/:table/:id */
export class SyncConflictRowParamsDto {
  @ApiProperty()
  @IsIn(CONFLICT_READABLE_TABLES)
  table!: string;

  @ApiProperty()
  @IsUUID('all')
  id!: string;
}
