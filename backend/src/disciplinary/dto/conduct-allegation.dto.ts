import {
  IsBoolean,
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * FR-001 / FR-004 / FR-020: the only accepted body for conduct intake. The
 * global ValidationPipe runs with whitelist + forbidNonWhitelisted, so a
 * client-supplied tenant_id, status, finding, sanction or guilt field is
 * rejected with 400 before any service runs.
 */
export class CreateConductAllegationDto {
  @ApiProperty({
    description:
      'Client-generated intent id; a replay with it yields one intake',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ description: 'Learner named in the report', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ description: 'Type of alleged incident', example: 'fighting' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  incident_type!: string;

  @ApiProperty({ description: 'Reported severity band', example: 'major' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  severity!: string;

  @ApiProperty({ description: 'Reporter narrative, stored as reported' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  narrative!: string;

  @ApiProperty({ description: 'Instant the event occurred (ISO 8601)' })
  @IsDateString()
  occurred_at!: string;

  @ApiProperty({ description: 'Instant the event was reported (ISO 8601)' })
  @IsDateString()
  reported_at!: string;

  @ApiProperty({
    description: 'IANA school time zone',
    example: 'Africa/Nairobi',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  school_time_zone!: string;

  @ApiProperty({ description: 'Vocabulary version in force at intake' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  vocabulary_version!: string;

  @ApiProperty({ description: 'Conduct policy version in force at intake' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  policy_version!: string;

  @ApiProperty({ description: 'Whether the reporter permits contact' })
  @IsBoolean()
  reporter_contact_permitted!: boolean;

  @ApiProperty({ description: 'Reporter flags immediate danger to a person' })
  @IsBoolean()
  immediate_danger!: boolean;

  @ApiPropertyOptional({
    description:
      'Reporter label; criminal or external labels are refused at intake',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  label?: string;
}
