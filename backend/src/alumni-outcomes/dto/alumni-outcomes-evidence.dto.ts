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
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}
