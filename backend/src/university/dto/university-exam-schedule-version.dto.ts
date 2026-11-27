import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsUUID,
} from 'class-validator';

/** POST /university/exams/schedule-versions (FR-012). */
export class PublishScheduleVersionDto {
  @ApiProperty({
    type: [String],
    description: 'Drafted timetable slot ids published together as one version',
    minItems: 1,
    maxItems: 100,
  })
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  slot_ids!: string[];

  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}
