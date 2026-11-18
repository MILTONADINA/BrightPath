import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsUUID } from 'class-validator';
import {
  INVIGILATOR_STATES,
  type InvigilatorState,
} from '../university-exam-invigilator-lifecycle.helper';

/** GET /university/exams/invigilators query (FR-011 lifecycle filter). */
export class ListInvigilatorsQueryDto {
  @ApiPropertyOptional({
    description: 'Tertiary exam timetable entry to scope the list to',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  timetableId?: string;

  @ApiPropertyOptional({
    description: 'Only assignments currently in this lifecycle state',
    enum: INVIGILATOR_STATES,
  })
  @IsOptional()
  @IsIn(INVIGILATOR_STATES)
  status?: InvigilatorState;
}
