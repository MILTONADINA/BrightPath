import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsISO8601,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

/** Body for POST /university/research/school-time-policies (school timezone version). */
export class RecordSchoolTimePolicyDto {
  @ApiProperty({ description: 'Idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'School (ADR-006 leaf) the policy governs',
    format: 'uuid',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    description: 'IANA timezone of the school, e.g. Africa/Nairobi',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  timezone!: string;

  @ApiProperty({
    description: 'Timezone-rule version in force for this policy',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  timezone_rule_version!: string;
}

/** Body for POST /university/research/:id/calendar-intervals. */
export class RecordCalendarIntervalDto {
  @ApiProperty({ description: 'Idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ description: 'Interval kind', enum: ['defence', 'deadline'] })
  @IsIn(['defence', 'deadline'])
  kind!: 'defence' | 'deadline';

  @ApiProperty({ description: 'Start instant with explicit offset or Z' })
  @IsISO8601({ strict: true })
  starts_at!: string;

  @ApiProperty({ description: 'End instant with explicit offset or Z' })
  @IsISO8601({ strict: true })
  ends_at!: string;
}
