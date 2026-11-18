import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * 200 response of GET /internal/cron/tertiary-notice-dispatch (FR-003). Either
 * the dispatch totals, or `skipped: schema_pending` with no totals when the
 * feature-86 migration is not applied.
 */
export class TertiaryNoticeDispatchRunResponseDto {
  @ApiProperty({ enum: [true] }) ok!: true;
  @ApiPropertyOptional({ enum: ['schema_pending'] }) skipped?: 'schema_pending';
  @ApiPropertyOptional() scopes?: number;
  @ApiPropertyOptional() claimed?: number;
  @ApiPropertyOptional() delivered?: number;
  @ApiPropertyOptional() denied?: number;
}
