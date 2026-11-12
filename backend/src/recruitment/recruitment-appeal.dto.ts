import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, IsUUID, Length } from 'class-validator';

/**
 * Record an applicant's appeal or correction request on a decision (FR-018).
 * It is appended beside the decision; the decision and its evidence are retained.
 */
export class RecordRecruitmentAppealDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id; a replay returns the same appeal.',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: ['appeal', 'correction'] })
  @IsIn(['appeal', 'correction'])
  kind!: 'appeal' | 'correction';

  @ApiProperty({ minLength: 1, maxLength: 2000 })
  @IsString()
  @Length(1, 2000)
  statement!: string;
}
