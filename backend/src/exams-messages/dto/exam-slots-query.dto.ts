import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

/**
 * Query params for GET /exams/timetable/slots.
 * `term_id` scopes the timetable to a single academic term; the slots are
 * derived from exam_timetable_entries whose parent session belongs to the term.
 */
export class ExamSlotsQueryDto {
  @ApiPropertyOptional({
    description: 'Academic term id to scope the exam slots to.',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  term_id?: string;
}
