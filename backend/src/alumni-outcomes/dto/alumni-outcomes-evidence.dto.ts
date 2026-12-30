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

export class AlumniEvidencePendingQueryDto extends AlumniEvidenceSchoolDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid', description: 'Last id seen' })
  @IsOptional()
  @IsUUID()
  after?: string;
}

export class AlumniEvidencePendingView {
  @ApiProperty({ format: 'uuid' }) submission_id!: string;
  @ApiProperty() subject_key!: string;
  @ApiProperty() reason!: string;
  @ApiProperty() policy_version_ref!: string;
  @ApiProperty({ type: String, format: 'date-time' }) snapshot_at!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) expires_at!: Date;
  @ApiProperty() submitted_by_me!: boolean;
}

export class AlumniEvidencePendingPageView {
  @ApiProperty({ type: [AlumniEvidencePendingView] })
  data!: AlumniEvidencePendingView[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}

export class AlumniEvidenceInForceView {
  @ApiProperty() version_id!: string;
  @ApiProperty() submission_id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ type: String, nullable: true })
  supersedes_version_id!: string | null;
  @ApiProperty() policy_version_ref!: string;
  @ApiProperty({ type: String, format: 'date-time' }) as_of!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) expires_at!: Date;
  @ApiProperty() state!: string;
  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true })
  data!: Record<string, unknown> | null;
}

export class AlumniEvidenceVersionView extends AlumniEvidenceInForceView {
  @ApiProperty() subject_key!: string;
}

export class AlumniEvidenceVersionPageView {
  @ApiProperty({ type: [AlumniEvidenceVersionView] })
  data!: AlumniEvidenceVersionView[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}

export class AlumniEvidenceSubmittedView {
  @ApiProperty() submission_id!: string;
  @ApiProperty() subject_key!: string;
  @ApiProperty() policy_version_ref!: string;
  @ApiProperty() replayed!: boolean;
}

export class AlumniEvidencePublishedView {
  @ApiProperty() version_id!: string;
  @ApiProperty() version!: number;
  @ApiProperty() state!: string;
  @ApiProperty() replayed!: boolean;
}
