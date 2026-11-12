import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsUUID, Max, Min } from 'class-validator';
import { MAX_PLAN_INVIGILATORS } from '../university-exam-seat-plan.helper';

/** POST /university/exams/timetable/:id/seat-plans (FR-015 proposal). */
export class ProposeExamSeatPlanDto {
  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description:
      'Invigilators the proposal names from the slot pool (proposal only; confers no authority)',
    example: 2,
    minimum: 1,
    maximum: MAX_PLAN_INVIGILATORS,
  })
  @IsInt()
  @Min(1)
  @Max(MAX_PLAN_INVIGILATORS)
  invigilators_required!: number;
}

/** POST /university/exams/timetable/:id/seat-plans/:planId/publish (FR-015). */
export class PublishExamSeatPlanDto {
  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}
