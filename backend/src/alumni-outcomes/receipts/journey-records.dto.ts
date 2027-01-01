import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { ALUMNI_EFFECTS } from '../alumni-journey-claims.helper';
import { AlumniEvidenceActDto } from '../dto/alumni-outcomes-evidence.dto';

const KINDS = ['CONSENT', 'PRIVACY', 'RECOVERY'] as const;
const REASONS = ['ENDED', 'WITHDRAWN'] as const;

export class AlumniJourneyRecordEnterDto extends AlumniEvidenceActDto {
  @ApiProperty({ enum: ALUMNI_EFFECTS })
  @IsIn(ALUMNI_EFFECTS)
  journey!: (typeof ALUMNI_EFFECTS)[number];

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  consent_statement?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  privacy_statement?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  recovery_statement?: string;

  @ApiProperty({ format: 'date-time' })
  @IsDateString()
  valid_until!: string;
}

export class AlumniJourneyRecordVerifyDto extends AlumniEvidenceActDto {
  @ApiProperty({ description: 'The record digest the verifier was shown' })
  @Matches(/^[a-f0-9]{64}$/)
  reviewed_digest!: string;
}

export class AlumniJourneyRecordEndDto extends AlumniEvidenceActDto {
  @ApiProperty({ enum: KINDS })
  @IsIn(KINDS)
  evidence!: (typeof KINDS)[number];

  @ApiProperty({ enum: REASONS })
  @IsIn(REASONS)
  reason!: (typeof REASONS)[number];
}

export class AlumniJourneyEndingDto {
  @ApiProperty({ enum: KINDS })
  evidence!: string;

  @ApiProperty({ enum: REASONS })
  reason!: string;
}

export class AlumniJourneyRecordDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  journey!: string;

  @ApiProperty({ type: String, nullable: true })
  consent_statement!: string | null;

  @ApiProperty({ type: String, nullable: true })
  privacy_statement!: string | null;

  @ApiProperty({ type: String, nullable: true })
  recovery_statement!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  valid_until!: Date;

  @ApiProperty()
  record_digest!: string;

  @ApiProperty({ enum: ['ENTERED', 'VERIFIED', 'SUBMITTED', 'PUBLISHED'] })
  status!: string;

  @ApiProperty({ type: [AlumniJourneyEndingDto] })
  ended!: AlumniJourneyEndingDto[];
}

export class AlumniJourneyRecordPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [AlumniJourneyRecordDto] })
  data!: AlumniJourneyRecordDto[];

  @ApiProperty({ type: String, nullable: true })
  next_cursor!: string | null;
}
