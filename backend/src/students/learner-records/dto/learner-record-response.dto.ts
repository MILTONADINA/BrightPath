import { ApiProperty } from '@nestjs/swagger';
import { StudentRecordPageMetaDto } from '../../dto/student-record-page-response.dto';
import { LEARNER_RECORD_ACTIONS } from '../learner-record.types';

export class LearnerRecordVersionViewDto {
  @ApiProperty({ format: 'uuid' })
  version_id!: string;

  @ApiProperty({ format: 'uuid' })
  record_id!: string;

  @ApiProperty({ format: 'uuid' })
  school_id!: string;

  @ApiProperty({ format: 'uuid' })
  student_id!: string;

  @ApiProperty({ type: 'integer' })
  version!: number;

  @ApiProperty({ enum: LEARNER_RECORD_ACTIONS })
  action!: string;
}

export class LearnerRecordPublicationViewDto {
  @ApiProperty({ format: 'uuid' })
  publication_id!: string;

  @ApiProperty({ format: 'uuid' })
  version_id!: string;

  @ApiProperty({ format: 'uuid' })
  published_by!: string;

  @ApiProperty({ format: 'date-time' })
  published_at!: Date;
}

export class LearnerRecordListItemDto extends LearnerRecordVersionViewDto {
  @ApiProperty({ type: String, nullable: true })
  reason!: string | null;

  @ApiProperty({ format: 'uuid' })
  drafted_by!: string;

  @ApiProperty({ format: 'date-time' })
  drafted_at!: Date;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  published_at!: Date | null;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    nullable: true,
    description: 'Content of the version; null for a revocation',
  })
  content!: Record<string, unknown> | null;
}

export class LearnerRecordListDto {
  @ApiProperty({ type: LearnerRecordListItemDto, isArray: true })
  data!: LearnerRecordListItemDto[];

  @ApiProperty({ type: StudentRecordPageMetaDto })
  meta!: StudentRecordPageMetaDto;
}
