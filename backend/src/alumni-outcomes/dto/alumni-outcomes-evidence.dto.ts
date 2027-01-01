import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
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

export class AlumniEvidenceSchoolDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

export class AlumniEvidenceActDto extends AlumniEvidenceSchoolDto {
  @ApiProperty({ format: 'uuid', description: 'One per act and content' })
  @IsUUID()
  intent_id!: string;
}

export class AlumniEvidencePublishDto extends AlumniEvidenceActDto {
  @ApiProperty({ description: 'The receipt digest the approver reviewed' })
  @Matches(/^[a-f0-9]{64}$/)
  reviewed_digest!: string;
}

export class AlumniEvidenceSubmitDto extends AlumniEvidenceActDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Identity of a verified receipt; no values come from here',
  })
  @IsUUID()
  receipt_id!: string;
}

export class AlumniEvidenceListQueryDto extends AlumniEvidenceSchoolDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ maxLength: 200, description: 'Last subject key seen' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  after?: string;
}

/** The subject of one version: a metric id, `level:filter` or `journey:surface`. */
export class AlumniEvidenceSubjectParamDto {
  @ApiProperty({ maxLength: 200 })
  @IsString()
  @MaxLength(200)
  subjectKey!: string;
}

export class AlumniEvidenceSubmissionResultDto {
  @ApiProperty({ format: 'uuid' })
  submission_id!: string;

  @ApiProperty()
  subject_key!: string;

  @ApiProperty()
  policy_version_ref!: string;

  @ApiProperty()
  replayed!: boolean;
}

export class AlumniEvidencePublicationResultDto {
  @ApiProperty({ format: 'uuid' })
  version_id!: string;

  @ApiProperty()
  version!: number;

  @ApiProperty({ enum: ['AVAILABLE', 'WITHHELD'] })
  state!: string;

  @ApiProperty()
  replayed!: boolean;
}

export class AlumniEvidenceVersionDto {
  @ApiProperty({ format: 'uuid' })
  version_id!: string;

  @ApiProperty({ format: 'uuid' })
  submission_id!: string;

  @ApiProperty()
  version!: number;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_version_id!: string | null;

  @ApiProperty()
  policy_version_ref!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  as_of!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  expires_at!: Date;

  @ApiProperty({ enum: ['AVAILABLE', 'WITHHELD'] })
  state!: string;

  @ApiProperty({ type: Object, nullable: true, additionalProperties: true })
  data!: object | null;
}

export class AlumniEvidenceListItemDto extends AlumniEvidenceVersionDto {
  @ApiProperty()
  subject_key!: string;
}

export class AlumniEvidencePageDto {
  @ApiProperty({ type: [AlumniEvidenceListItemDto], maxItems: 100 })
  data!: AlumniEvidenceListItemDto[];

  @ApiProperty({ type: String, nullable: true })
  next_cursor!: string | null;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}
