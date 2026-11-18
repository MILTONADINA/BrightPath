import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  ADMISSIONS_LEAD_CHANNELS,
  AdmissionsLeadChannel,
} from './admissions-lead-submit.dto';

export const ADMISSIONS_LEAD_DISPOSITIONS = [
  'CONTACTED',
  'NO_ANSWER',
  'PROVIDER_TIMEOUT',
  'WRONG_RECIPIENT',
  'OPT_OUT',
  'APPROVED_FOR_APPLICATION',
  'NOT_PURSUED',
] as const;

export type AdmissionsLeadDisposition =
  (typeof ADMISSIONS_LEAD_DISPOSITIONS)[number];

export const ADMISSIONS_LEAD_STATES = [
  'PENDING_FOLLOW_UP',
  'CONVERTED',
  'CLOSED',
] as const;

/** BP-LEAD-FOLLOWUP-001 body (FR-015): one contact attempt and its disposition. */
export class AdmissionsLeadFollowUpDto {
  @ApiProperty({ maxLength: 120, description: 'Stable intent identifier' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'School leaf organization id' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ maxLength: 80, description: 'Must equal the lead purpose' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  purpose!: string;

  @ApiProperty({
    enum: ADMISSIONS_LEAD_CHANNELS,
    description: 'Must equal the channel the visitor chose',
  })
  @IsIn(ADMISSIONS_LEAD_CHANNELS)
  channel!: AdmissionsLeadChannel;

  @ApiProperty({ enum: ADMISSIONS_LEAD_DISPOSITIONS })
  @IsIn(ADMISSIONS_LEAD_DISPOSITIONS)
  disposition!: AdmissionsLeadDisposition;

  @ApiProperty({
    format: 'uuid',
    description: 'Assigned owner; must hold the follow-up capability here',
  })
  @IsUUID()
  assigned_owner_id!: string;
}

/** BP-LEAD-CONVERSION-IDENTITY-001 body (FR-014). It carries no identity field. */
export class AdmissionsLeadConvertDto {
  @ApiProperty({ maxLength: 120, description: 'Stable intent identifier' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'School leaf organization id' })
  @IsUUID()
  organization_id!: string;
}

/** Lead inbox query (FR-013). `limit` is at most 100. */
export class AdmissionsLeadListQueryDto {
  @ApiProperty({ format: 'uuid', description: 'School leaf organization id' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({ enum: ADMISSIONS_LEAD_STATES })
  @IsOptional()
  @IsIn(ADMISSIONS_LEAD_STATES)
  state?: (typeof ADMISSIONS_LEAD_STATES)[number];

  @ApiPropertyOptional({ maxLength: 2048 })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
