import { IsIn, IsString, IsUUID, Length, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { COMMIT_MARK_STATUSES } from './attendance-configured-commit.dto';

/**
 * A reasoned correction of one committed learner mark. The reason is mandatory
 * (LB-07-ATTENDANCE) and must contain a non-blank character.
 */
export class CorrectAttendanceMarkDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay returns the same correction',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  learner_id!: string;

  @ApiProperty({ enum: COMMIT_MARK_STATUSES })
  @IsIn(COMMIT_MARK_STATUSES)
  status!: (typeof COMMIT_MARK_STATUSES)[number];

  @ApiProperty({ minLength: 1, maxLength: 500 })
  @IsString()
  @Length(1, 500)
  @Matches(/\S/, { message: 'reason must not be blank' })
  reason!: string;
}
