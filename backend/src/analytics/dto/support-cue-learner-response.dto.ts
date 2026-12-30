import { ApiProperty } from '@nestjs/swagger';
import { LmsAnalyticsSupportCueQueueRowDto } from './support-cue-response.dto';

/** One learner with the open cues waiting for a person (FR-005, J062). */
export class LmsAnalyticsSupportCueLearnerDto {
  @ApiProperty({ format: 'uuid' })
  studentId!: string;

  @ApiProperty()
  firstName!: string;

  @ApiProperty()
  lastName!: string;

  @ApiProperty()
  admissionNumber!: string;

  @ApiProperty({
    type: [LmsAnalyticsSupportCueQueueRowDto],
    description: 'Each open cue with its reasons; never a score or a level',
  })
  cues!: LmsAnalyticsSupportCueQueueRowDto[];
}

export class LmsAnalyticsSupportCueLearnerPageDto {
  @ApiProperty({ type: [LmsAnalyticsSupportCueLearnerDto] })
  rows!: LmsAnalyticsSupportCueLearnerDto[];

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  nextCursor!: string | null;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}
