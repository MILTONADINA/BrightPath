import {
  IsUUID,
  IsNumber,
  IsInt,
  Min,
  Max,
  IsString,
  IsOptional,
  IsISO8601,
  IsEnum,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum SyncGradeClientIntent {
  Overwrite = 'overwrite',
  Create = 'create',
}

/**
 * Field-whitelisted sync-push payload for `grades`. tenant_id, entered_by,
 * entered_at, percentage (computed), created_at, updated_at, deleted_at are
 * ALWAYS server-derived — never accepted from the client (mass-assignment
 * guard). Validated with forbidNonWhitelisted inside SyncUpsertService.
 */
export class SyncPushGradeDto {
  @ApiProperty({ format: 'uuid', description: 'Client-generated record UUID' })
  @IsUUID()
  id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  subject_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  assessment_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  class_section_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  term_id!: string;

  @ApiProperty({ minimum: 0, maximum: 9999.99 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9999.99)
  marks_obtained!: number;

  @ApiProperty({ minimum: 1, maximum: 9999 })
  @IsInt()
  @Min(1)
  @Max(9999)
  max_marks!: number;

  @ApiPropertyOptional({ maxLength: 5 })
  @IsOptional()
  @IsString()
  @MaxLength(5)
  letter_grade?: string;

  @ApiPropertyOptional({ minimum: 0, maximum: 2147483647 })
  @IsOptional()
  @IsInt()
  @Min(0)
  // Cap at int4 max — matches the online CreateGradeDto.points. Without it a
  // value > 2147483647 overflows the int4 grades.points column → 500, which
  // makes the offline sync record self-evict (grade lost).
  @Max(2147483647)
  points?: number;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  remarks?: string;

  @ApiPropertyOptional({
    description:
      "Client's last-known server updated_at; when present, enables stale-write (409) conflict detection (ISO8601)",
  })
  @IsOptional()
  @IsISO8601()
  _base_updated_at?: string;

  @ApiPropertyOptional({
    enum: SyncGradeClientIntent,
    description:
      'Explicit client write intent; omitted payloads retain strict replay semantics',
  })
  @IsOptional()
  @IsEnum(SyncGradeClientIntent)
  _client_intent?: SyncGradeClientIntent;

  @ApiPropertyOptional({
    format: 'date-time',
    description:
      'UTC creation time of the queued client operation; retained for queue diagnostics and never authorizes tombstone revival',
  })
  @IsOptional()
  @IsISO8601()
  _client_created_at?: string;

  @ApiPropertyOptional({
    maxLength: 64,
    description:
      'Opaque server-issued capability for one exact grade tombstone and payload',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  _tombstone_token?: string;

  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  _version?: string;
}
