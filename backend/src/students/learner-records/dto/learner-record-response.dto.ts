import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { StudentRecordPageMetaDto } from '../../dto/student-record-page-response.dto';
import { LEARNER_RECORD_ACTIONS } from '../learner-record.types';
import { LearnerRecordContentDto } from './learner-record-content.dto';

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

export class LearnerRecordInForceDto {
  @ApiProperty({ type: 'integer' })
  version!: number;

  @ApiPropertyOptional({ type: () => LearnerRecordContentDto })
  content?: LearnerRecordContentDto;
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

  // The content of the version; absent (not null) for a revocation. Nothing
  // but the type is declared, so the schema is a plain $ref: the wire-contract
  // inventory follows that, not the allOf a description or nullable produces.
  @ApiPropertyOptional({ type: () => LearnerRecordContentDto })
  content?: LearnerRecordContentDto;

  // FR-023: on a draft only, who drafted it and the version it would follow.
  @ApiPropertyOptional()
  drafted_by_name?: string;

  @ApiPropertyOptional({ type: () => LearnerRecordInForceDto })
  in_force?: LearnerRecordInForceDto;
}

export class LearnerRecordListDto {
  @ApiProperty({ type: LearnerRecordListItemDto, isArray: true })
  data!: LearnerRecordListItemDto[];

  @ApiProperty({ type: StudentRecordPageMetaDto })
  meta!: StudentRecordPageMetaDto;

  // INV-VERIFY-202: a cursor over live rows ordered by drafted_at, then id.
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}
