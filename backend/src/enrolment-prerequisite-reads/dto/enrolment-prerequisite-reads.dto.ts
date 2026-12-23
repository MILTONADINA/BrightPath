import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  LIST_CURSOR_MAX_LENGTH,
  LIST_CURSOR_PATTERN,
  LIST_CURSOR_QUERY_DESCRIPTION,
  LIST_CURSOR_RESPONSE_DESCRIPTION,
} from '../../common/bound-list-cursor.helper';
import { queryInt } from '../../common/dto/query-int.transform';
import { PAGE_LIMIT_MAX } from '../../common/page-consistency.helper';
import { EnrolmentPrerequisiteRecordView } from '../../enrolment-create/dto/enrolment-response.dto';

/** Query of GET /enrolment-prerequisites (FR-021). */
export class ListEnrolmentPrerequisiteRecordsQueryDto {
  @ApiProperty({ format: 'uuid', description: 'School (organization)' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Learner (student) id' })
  @IsUUID()
  learner_id!: string;

  @ApiPropertyOptional({
    description: LIST_CURSOR_QUERY_DESCRIPTION,
    maxLength: LIST_CURSOR_MAX_LENGTH,
  })
  @IsOptional()
  @IsString()
  @MaxLength(LIST_CURSOR_MAX_LENGTH)
  @Matches(LIST_CURSOR_PATTERN)
  cursor?: string;

  @ApiPropertyOptional({
    type: 'integer',
    minimum: 1,
    maximum: PAGE_LIMIT_MAX,
    default: 25,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(PAGE_LIMIT_MAX)
  @Transform(({ value }) => queryInt(value))
  limit?: number;
}

/** Query of GET /enrolment-prerequisite-policies/published-kinds (FR-021). */
export class PublishedPrerequisiteKindsQueryDto {
  @ApiProperty({ format: 'uuid', description: 'School (organization)' })
  @IsUUID()
  organization_id!: string;
}

export class EnrolmentPrerequisiteRecordPageView {
  @ApiProperty({ type: [EnrolmentPrerequisiteRecordView] })
  data!: EnrolmentPrerequisiteRecordView[];
  @ApiProperty({
    type: String,
    nullable: true,
    description: LIST_CURSOR_RESPONSE_DESCRIPTION,
  })
  next_cursor!: string | null;
  @ApiProperty({
    type: Boolean,
    description: 'True when no further page exists',
  })
  complete!: boolean;
}

export class PublishedPrerequisiteKindsView {
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) policy_version_id!: string;
  @ApiProperty({ type: [String] }) prerequisite_kinds!: string[];
}
