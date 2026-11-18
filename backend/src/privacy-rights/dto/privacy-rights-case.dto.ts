import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';
import {
  RIGHTS_CASE_STATUSES,
  RIGHTS_CASE_TYPES,
  RightsCaseStatus,
  RightsCaseType,
} from '../rights-case-policy.helper';

export const PRIVACY_INTAKE_CHANNELS = [
  'SCHOOL_OFFICE',
  'WRITTEN_LETTER',
  'EMAIL',
  'PHONE',
  'ASSISTED_IN_PERSON',
] as const;
export type PrivacyIntakeChannel = (typeof PRIVACY_INTAKE_CHANNELS)[number];

/**
 * SEC-F8-REV-5: every channel a stored rights case may carry. SELF_SERVICE is
 * written only by the backend (POST /gdpr/me/data-erasure, SEC-F14) for the
 * authenticated subject; it is deliberately NOT in PRIVACY_INTAKE_CHANNELS, so
 * a case handler cannot record an intake as if the subject had filed it.
 */
export const SELF_SERVICE_INTAKE_CHANNEL = 'SELF_SERVICE' as const;
export const RIGHTS_CASE_INTAKE_CHANNELS = [
  ...PRIVACY_INTAKE_CHANNELS,
  SELF_SERVICE_INTAKE_CHANNEL,
] as const;
export type RightsCaseIntakeChannel =
  (typeof RIGHTS_CASE_INTAKE_CHANNELS)[number];

/** Feature 83 US-83.7: identity-opaque intake recorded by a case handler. */
export class PrivacyOpenRightsCaseDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id; replay returns the same case',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: RIGHTS_CASE_TYPES })
  @IsIn(RIGHTS_CASE_TYPES)
  case_type!: RightsCaseType;

  @ApiProperty({ enum: PRIVACY_INTAKE_CHANNELS })
  @IsIn(PRIVACY_INTAKE_CHANNELS)
  intake_channel!: PrivacyIntakeChannel;

  @ApiProperty({
    description:
      'The identifier the requester gave for the subject (email, admission number). Stored only as a digest.',
    minLength: 3,
    maxLength: 320,
  })
  @IsString()
  @Length(3, 320)
  claimed_subject!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'School leaf to file under; must be within the handler scope',
  })
  @IsOptional()
  @IsUUID()
  organization_id?: string;
}

export class PrivacyListRightsCasesQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'nextCursor from the previous page',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ enum: RIGHTS_CASE_STATUSES })
  @IsOptional()
  @IsIn(RIGHTS_CASE_STATUSES)
  status?: RightsCaseStatus;

  @ApiPropertyOptional({ enum: RIGHTS_CASE_TYPES })
  @IsOptional()
  @IsIn(RIGHTS_CASE_TYPES)
  case_type?: RightsCaseType;
}

/** The only intake response: identical for existing, absent and duplicate subjects. */
export class PrivacyRightsIntakeAcknowledgementDto {
  @ApiProperty({ format: 'uuid' })
  caseRef!: string;

  @ApiProperty({ enum: ['RECEIVED'] })
  status!: 'RECEIVED';
}
