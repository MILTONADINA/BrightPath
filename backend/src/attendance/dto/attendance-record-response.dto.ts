import { ApiProperty } from '@nestjs/swagger';

/**
 * INV-CONTRACT-023: the register record PATCH /attendance/records/:id answers
 * (AttendanceRecordsService.updateRecord: the attendance_records row with its
 * class and entries). `date` is a @db.Date column and serialises as an ISO
 * date-time at UTC midnight; timestamps are @db.Timestamptz.
 */
export class AttendanceRecordResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  organization_id!: string | null;

  @ApiProperty({ format: 'uuid' })
  class_id!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  date!: string;

  @ApiProperty({ format: 'uuid' })
  marked_by!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  marked_at!: string;

  @ApiProperty({ description: 'Register state, e.g. draft or committed' })
  status!: string;

  @ApiProperty({ type: String, nullable: true })
  notes!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updated_at!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'The class row the register belongs to',
  })
  classes!: Record<string, unknown>;

  @ApiProperty({
    type: 'array',
    items: { type: 'object', additionalProperties: true },
    description:
      'Register entries, each with its student identity (ATTENDANCE_ENTRIES_INCLUDE)',
  })
  attendance_entries!: Array<Record<string, unknown>>;
}

/** DELETE /attendance/records/:id: the draft register rows discarded (discardDraftAttendanceRegister). */
export class AttendanceRegisterDiscardResponseDto {
  @ApiProperty({ type: Number, minimum: 0 })
  count!: number;
}
