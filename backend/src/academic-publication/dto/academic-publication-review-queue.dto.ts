import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsUUID,
  IsString,
  Matches,
  MaxLength,
  Max,
  Min,
} from 'class-validator';
import { LIST_CURSOR_ID_DTO_PATTERN } from '../../common/bound-list-cursor.helper';

/** Keyset page of grade versions routed to reviewers for one assessment. */
export class AcademicPublicationReviewQueueQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  assessment_id!: string;

  @ApiPropertyOptional({
    maxLength: 220,
    description:
      'Opaque integrity-bound next_cursor for the same endpoint, assessment, tenant and school',
  })
  @IsOptional()
  @IsString()
  @MaxLength(220)
  @Matches(LIST_CURSOR_ID_DTO_PATTERN)
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

/** The school's current signed assessment policy stages (booleans only). */
export class AcademicPublicationReviewPolicyDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  version!: number;

  @ApiProperty()
  moderation_required!: boolean;
}

/** One recorded moderation or approval decision with reviewer provenance. */
export class AcademicPublicationReviewRecordDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['MODERATION', 'APPROVAL'] })
  kind!: string;

  @ApiProperty()
  outcome!: string;

  @ApiProperty({ format: 'uuid' })
  reviewer_id!: string;

  @ApiProperty({ type: String, nullable: true })
  reviewer_name!: string | null;

  @ApiProperty({ type: String, nullable: true })
  note!: string | null;

  @ApiProperty()
  conflict_declared!: boolean;

  @ApiProperty()
  base_version!: number;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  result_version_id!: string | null;

  @ApiProperty({ format: 'date-time' })
  decided_at!: string;
}

/** Grade version as shown to staff; decimals are exact strings. */
export class AcademicPublicationReviewVersionDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) assessment_id!: string;
  @ApiProperty({ format: 'uuid' }) learner_id!: string;
  @ApiProperty() version!: number;
  @ApiProperty() state!: string;
  @ApiProperty() source!: string;
  @ApiProperty({ type: String, nullable: true }) value!: string | null;
  @ApiProperty({ enum: ['NOT_ENTERED', 'ENTERED'] }) value_status!: string;
  @ApiProperty() max_value!: string;
  @ApiProperty({ type: Number, nullable: true }) base_version!: number | null;
  @ApiProperty({ type: String, nullable: true })
  supersedes_version_id!: string | null;
  @ApiProperty({ type: String, nullable: true })
  correction_of_version_id!: string | null;
  @ApiProperty({ type: String, nullable: true }) appeal_id!: string | null;
  @ApiProperty({ type: String, nullable: true }) reason!: string | null;
  @ApiProperty({ format: 'uuid' }) acted_by!: string;
  @ApiProperty({ format: 'date-time' }) acted_at!: string;
}

export class AcademicPublicationReviewQueueItemDto {
  @ApiProperty({ type: String, nullable: true })
  learner_name!: string | null;

  @ApiProperty({ type: AcademicPublicationReviewVersionDto })
  version!: AcademicPublicationReviewVersionDto;

  @ApiProperty({
    description: 'Server-derived: the caller prepared this grade (any role)',
  })
  actor_is_preparer!: boolean;

  @ApiProperty({ type: [AcademicPublicationReviewRecordDto] })
  reviews!: AcademicPublicationReviewRecordDto[];
}

export class AcademicPublicationReviewQueuePageDto {
  @ApiProperty({ type: AcademicPublicationReviewPolicyDto, nullable: true })
  policy!: AcademicPublicationReviewPolicyDto | null;

  @ApiProperty({ type: [AcademicPublicationReviewQueueItemDto] })
  items!: AcademicPublicationReviewQueueItemDto[];

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Opaque integrity-bound continuation cursor',
  })
  next_cursor!: string | null;
}
