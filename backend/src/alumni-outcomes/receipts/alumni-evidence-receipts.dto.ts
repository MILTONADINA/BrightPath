import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  Matches,
  Max,
  Min,
} from 'class-validator';
import {
  AlumniEvidenceActDto,
  AlumniEvidenceSchoolDto,
} from '../dto/alumni-outcomes-evidence.dto';

const FAMILIES = ['METRIC_VALUES', 'GEOGRAPHY'] as const;
const REASONS = ['FIRST_RECORD', 'CORRECTION', 'REFRESH'] as const;

export class AlumniReceiptEnterDto extends AlumniEvidenceActDto {
  @ApiProperty({ enum: FAMILIES })
  @IsIn(FAMILIES)
  family!: (typeof FAMILIES)[number];

  @ApiProperty({ format: 'uuid', description: 'Picked from the measure list' })
  @IsUUID()
  definition_id!: string;

  @ApiProperty({ enum: REASONS })
  @IsIn(REASONS)
  reason_code!: (typeof REASONS)[number];
}

export class AlumniReceiptVerifyDto extends AlumniEvidenceActDto {
  @ApiProperty({ description: 'The receipt digest the verifier was shown' })
  @Matches(/^[a-f0-9]{64}$/)
  reviewed_digest!: string;
}

export class AlumniReceiptPageQueryDto extends AlumniEvidenceSchoolDto {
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

export class AlumniReceiptDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty({ enum: FAMILIES })
  family!: string;

  @ApiProperty()
  measure_name!: string;

  @ApiProperty({ enum: REASONS })
  reason_code!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  snapshot_at!: Date;

  @ApiProperty()
  data_digest!: string;

  @ApiProperty({ enum: ['ENTERED', 'VERIFIED', 'SUBMITTED', 'PUBLISHED'] })
  status!: string;

  @ApiProperty({ type: String, nullable: true })
  publication_state!: string | null;

  @ApiProperty({ format: 'uuid' })
  entered_by!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  verified_by!: string | null;
}

export class AlumniReceiptPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [AlumniReceiptDto], maxItems: 100 })
  data!: AlumniReceiptDto[];

  @ApiProperty({ type: String, nullable: true })
  next_cursor!: string | null;
}

export class AlumniReceiptMeasureDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  purpose!: string | null;
}

export class AlumniReceiptMeasurePageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [AlumniReceiptMeasureDto], maxItems: 100 })
  data!: AlumniReceiptMeasureDto[];

  @ApiProperty({ type: String, nullable: true })
  next_cursor!: string | null;
}
