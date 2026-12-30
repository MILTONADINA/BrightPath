import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';

/** Feature 48 FR-007 DTOs for the engagement (non-financial) service lifecycle. */
const INTENT_PATTERN = /^[A-Za-z0-9._:-]{8,128}$/;

export class AlumniServiceContributionIntentDto {
  @ApiProperty({
    description: 'Logical mutation id (replay returns the committed fact)',
  })
  @IsString()
  @Matches(INTENT_PATTERN)
  intent_id!: string;

  @ApiProperty({
    description: 'Leaf school (ADR-006) of the contribution',
    format: 'uuid',
  })
  @IsUUID()
  organization_id!: string;
}

export class AlumniServiceContributionScheduleDto extends AlumniServiceContributionIntentDto {
  @ApiProperty({
    description: 'Agreed session instant (UTC, ISO 8601)',
    type: String,
    format: 'date-time',
  })
  @IsDateString({ strict: true })
  scheduled_at!: string;
}

export class AlumniServiceContributionCompleteDto extends AlumniServiceContributionIntentDto {
  @ApiProperty({
    description: 'Independent evidence reference for the outcome',
    maxLength: 256,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(256)
  evidence_ref!: string;

  @ApiProperty({ enum: ['PERFORMED', 'MISSED', 'UNPROVED'] })
  @IsIn(['PERFORMED', 'MISSED', 'UNPROVED'])
  outcome!: 'PERFORMED' | 'MISSED' | 'UNPROVED';
}

export class AlumniServiceContributionIdParamDto {
  @ApiProperty({
    description: 'Engagement contribution family id',
    format: 'uuid',
  })
  @IsUUID()
  id!: string;
}
