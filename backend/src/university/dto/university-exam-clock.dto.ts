import { ApiProperty } from '@nestjs/swagger';
import {
  EXAM_CALENDAR_ID,
  EXAM_CLOCK_SOURCE,
} from '../university-exam-clock.helper';

/** GET /university/exams/clock response (FR-005 clock provenance). */
export class ExamClockProvenanceDto {
  @ApiProperty({
    description: 'Authoritative instant (server UTC)',
    format: 'date-time',
  })
  registered_instant!: Date;

  @ApiProperty({
    description:
      'School-local wall time stored as the UTC representation of its components',
    format: 'date-time',
  })
  registered_local_time!: Date;

  @ApiProperty({ description: 'IANA timezone of the school clock' })
  clock_timezone!: string;

  @ApiProperty({ enum: [EXAM_CALENDAR_ID] })
  calendar_id!: string;

  @ApiProperty({ enum: [EXAM_CLOCK_SOURCE] })
  clock_source!: string;
}
