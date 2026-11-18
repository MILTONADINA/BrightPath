import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';

/** POST /university/exams/components (FR-008). */
export class CreateExamComponentDto {
  @ApiProperty({ description: 'Exam period', format: 'uuid' })
  @IsUUID()
  exam_period_id!: string;

  @ApiProperty({ description: 'Course offering', format: 'uuid' })
  @IsUUID()
  course_offering_id!: string;

  @ApiProperty({
    description: 'Stable component key within the course and period',
    example: 'paper-1',
    maxLength: 63,
  })
  @IsString()
  @Matches(/^[a-z0-9][a-z0-9_-]{0,62}$/)
  component_key!: string;

  @ApiProperty({ description: 'Component name', example: 'Paper 1 (written)' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name!: string;

  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

/** GET /university/exams/components?examPeriodId= (FR-008). */
export class ListExamComponentsQueryDto {
  @ApiProperty({ description: 'Exam period', format: 'uuid' })
  @IsUUID()
  examPeriodId!: string;
}
