import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  BadRequestException,
  ParseArrayPipe,
  type ArgumentMetadata,
} from '@nestjs/common';
import {
  IsString,
  IsUUID,
  IsOptional,
  IsEnum,
  Matches,
  MaxLength,
} from 'class-validator';

/**
 * Hard cap on the number of attendance entries accepted by the bulk upsert
 * endpoint. One class roster is the largest legitimate batch; bounding the
 * array bounds the read (the existing-entry lookup `take`) AND the amplified
 * per-row $transaction write (write-amplification DoS).
 */
export const MAX_BULK_ATTENDANCE_ENTRIES = 500;

export class UpsertAttendanceEntryDto {
  @ApiProperty({ description: 'Attendance record ID', format: 'uuid' })
  @IsUUID()
  attendance_record_id!: string;

  @ApiProperty({ description: 'Student ID', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({
    description: 'Attendance status',
    enum: ['present', 'absent', 'late', 'excused', 'half_day'],
  })
  @IsEnum(['present', 'absent', 'late', 'excused', 'half_day'])
  status!: string;

  @ApiPropertyOptional({ description: 'Notes or reason for absence' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @ApiPropertyOptional({
    description: 'Arrival time (for late students)',
    example: '08:15',
  })
  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, {
    message: 'arrival_time must be HH:mm or HH:mm:ss',
  })
  arrival_time?: string;

  @ApiPropertyOptional({
    description:
      'Required to change an existing mark on a committed register (a correction): why the mark changes. The prior value is kept.',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  correction_reason?: string;
}

/**
 * Validation pipe for POST /attendance/entries/bulk.
 *
 * The body is a top-level array (`@Body() dtos: UpsertAttendanceEntryDto[]`),
 * which the global ValidationPipe SKIPS — NestJS treats the `Array` metatype as
 * a built-in and never runs class-validator on the elements. Without this pipe
 * the `status` enum is unenforced, extra columns (`id`, `created_at`, …) ride
 * through the downstream `{ ...entry }` spread (mass-assignment), and the array
 * is uncapped (write-amplification DoS). This pipe restores the per-element
 * contract that the single-entry sibling endpoint already gets for free:
 *  - validates every element against {@link UpsertAttendanceEntryDto}
 *  - strips/rejects unknown fields (whitelist + forbidNonWhitelisted)
 *  - bounds the array to {@link MAX_BULK_ATTENDANCE_ENTRIES}
 *
 * Kept as a top-level array (not wrapped in `{ items: [] }`) so existing portal
 * and Flutter callers that POST a raw array stay compatible.
 */
export class BulkAttendanceEntriesArrayPipe extends ParseArrayPipe {
  constructor() {
    super({
      items: UpsertAttendanceEntryDto,
      whitelist: true,
      forbidNonWhitelisted: true,
    });
  }

  async transform(
    value: unknown,
    metadata: ArgumentMetadata,
  ): Promise<UpsertAttendanceEntryDto[]> {
    if (Array.isArray(value) && value.length > MAX_BULK_ATTENDANCE_ENTRIES) {
      throw new BadRequestException(
        `Bulk attendance payload exceeds the ${MAX_BULK_ATTENDANCE_ENTRIES}-row limit (received ${value.length})`,
      );
    }
    return (await super.transform(
      value,
      metadata,
    )) as UpsertAttendanceEntryDto[];
  }
}
