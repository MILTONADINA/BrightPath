import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { SCHOOL_CAPABILITIES } from '../../auth/role-grants/school-capability.catalogue';

/** An instant must say its time zone: a bare local time is a guess. */
const ZONED = /(Z|[+-]\d{2}:\d{2})$/;
export const SCHOOL_CAPABILITY_GRANT_STATES = [
  'SCHEDULED',
  'ACTIVE',
  'ENDED',
  'WITHDRAWN',
] as const;
export type SchoolCapabilityGrantState =
  (typeof SCHOOL_CAPABILITY_GRANT_STATES)[number];

export class GrantSchoolCapabilityDto {
  @ApiProperty({ format: 'uuid', description: 'Applied once per school' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    type: String,
    description: 'One capability of the closed catalogue (FR-080)',
  })
  @IsIn(Object.keys(SCHOOL_CAPABILITIES))
  capability!: string;

  @ApiProperty({ format: 'uuid', description: 'Never the caller' })
  @IsUUID()
  person_id!: string;

  @ApiPropertyOptional({
    format: 'date-time',
    description: 'Omit to start now, by the database clock',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(ZONED)
  @MaxLength(40)
  effective_from?: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  @Matches(ZONED)
  @MaxLength(40)
  effective_to!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

export class WithdrawSchoolCapabilityDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

export class SchoolCapabilityGrantDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String })
  capability!: string;

  @ApiProperty({ format: 'uuid' })
  person_id!: string;

  @ApiProperty({ format: 'uuid' })
  granted_by!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  effective_from!: Date;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  effective_to!: Date | null;

  @ApiProperty({ enum: ['NONE', 'REQUIRED'] })
  mfa_condition!: string;

  @ApiProperty({ enum: SCHOOL_CAPABILITY_GRANT_STATES })
  state!: SchoolCapabilityGrantState;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  withdrawn_at!: Date | null;

  @ApiProperty({ type: String, nullable: true })
  withdrawal_reason!: string | null;
}
