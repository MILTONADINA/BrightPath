import {
  IsUUID,
  IsDateString,
  IsString,
  IsOptional,
  IsISO8601,
  MaxLength,
  IsIn,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Field-whitelisted sync-push payload for `attendance_records`. Only the
 * columns an offline client may set are present; tenant_id, marked_by,
 * marked_at, created_at and updated_at are ALWAYS derived server-side (never
 * trusted from the client) — preventing mass-assignment. Validated with
 * forbidNonWhitelisted inside SyncUpsertService.
 */
export class SyncPushAttendanceDto {
  @ApiProperty({ format: 'uuid', description: 'Client-generated record UUID' })
  @IsUUID()
  id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  class_id!: string;

  @ApiProperty({ description: 'Attendance date (YYYY-MM-DD)' })
  @IsDateString()
  date!: string;

  @ApiPropertyOptional({ enum: ['draft', 'submitted', 'approved'] })
  @IsOptional()
  @IsIn(['draft', 'submitted', 'approved'])
  status?: string;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @ApiPropertyOptional({
    description:
      "Client's last-known server updated_at; when present, enables stale-write (409) conflict detection (ISO8601)",
  })
  @IsOptional()
  @IsISO8601()
  _base_updated_at?: string;

  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  _version?: string;
}
