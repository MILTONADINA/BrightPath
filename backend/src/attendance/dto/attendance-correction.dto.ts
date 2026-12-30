import { CanonicalUuid } from '../../common/validation/canonical-uuid';
import {
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Length,
  Matches,
  Min,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { COMMIT_MARK_STATUSES } from './attendance-configured-commit.dto';

/**
 * A reasoned correction of one committed learner mark. The reason is mandatory
 * (LB-07-ATTENDANCE) and must contain a non-blank character. The reviewer's base
 * version is mandatory too: a correction against a version that is no longer the
 * latest is refused, never rebased (FR-010).
 */
export class CorrectAttendanceMarkDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay returns the same correction',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @CanonicalUuid()
  @IsUUID()
  learner_id!: string;

  @ApiProperty({
    example: 1,
    minimum: 1,
    description:
      'version_no of the mark the reviewer saw: 1 is the commit mark, n is correction n. A stale base is refused with ATTENDANCE_CORRECTION_CONFLICT.',
  })
  @IsInt()
  @Min(1)
  base_version_no!: number;

  @ApiProperty({ enum: COMMIT_MARK_STATUSES })
  @IsIn(COMMIT_MARK_STATUSES)
  status!: (typeof COMMIT_MARK_STATUSES)[number];

  @ApiProperty({ minLength: 1, maxLength: 500 })
  @IsString()
  @Length(1, 500)
  @Matches(/\S/, { message: 'reason must not be blank' })
  reason!: string;
}
