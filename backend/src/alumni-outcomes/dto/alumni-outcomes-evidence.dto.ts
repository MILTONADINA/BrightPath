import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class AlumniEvidenceSchoolDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

export class AlumniEvidenceSubmitDto extends AlumniEvidenceSchoolDto {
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

/** What a creator gets back for one submitted receipt. */
export class AlumniEvidenceSubmittedView {
  @ApiProperty({ format: 'uuid' }) submission_id!: string;
  @ApiProperty() subject_key!: string;
  @ApiProperty() policy_version_ref!: string;
  @ApiProperty() replayed!: boolean;
}

/** What an approver gets back for one publication. */
export class AlumniEvidencePublishedView {
  @ApiProperty({ format: 'uuid' }) version_id!: string;
  @ApiProperty() version!: number;
  @ApiProperty() state!: string;
  @ApiProperty() replayed!: boolean;
}

/** The version in force for one subject; `data` is null when withheld. */
export class AlumniEvidenceVersionView {
  @ApiProperty({ format: 'uuid' }) version_id!: string;
  @ApiProperty({ format: 'uuid' }) submission_id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_version_id!: string | null;
  @ApiProperty() policy_version_ref!: string;
  @ApiProperty({ type: String, format: 'date-time' }) as_of!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) expires_at!: Date;
  @ApiProperty() state!: string;
  @ApiProperty({ type: Object, nullable: true }) data!: object | null;
}

export class AlumniEvidenceSubjectVersionView extends AlumniEvidenceVersionView {
  @ApiProperty() subject_key!: string;
}

/** One keyset page of the versions in force, by subject key. */
export class AlumniEvidencePageView {
  @ApiProperty({ type: () => [AlumniEvidenceSubjectVersionView] })
  data!: AlumniEvidenceSubjectVersionView[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}
