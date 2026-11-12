import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDate,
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
import { ATTENDANCE_STATUSES } from '../tertiary-graduation-rules.helper';
import { TertiaryIntentDto, TertiarySchoolDto } from './tertiary-base.dto';

export class TertiaryPublishCeremonyDto extends TertiaryIntentDto {
  @ApiProperty({
    maxLength: 128,
    description: 'Stable key shared by every version of one ceremony',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  ceremony_key!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title!: string;

  @ApiProperty({
    maxLength: 64,
    description: 'Audience this ceremony version is for',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  audience!: string;

  @ApiProperty({ minimum: 1, maximum: 100000 })
  @IsInt()
  @Min(1)
  @Max(100000)
  capacity!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  @Type(() => Date)
  @IsDate()
  interval_start!: Date;

  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Exclusive end (half-open interval)',
  })
  @Type(() => Date)
  @IsDate()
  interval_end!: Date;
}

export class TertiaryRegisterCeremonyDto extends TertiaryIntentDto {
  @ApiProperty({ format: 'uuid', description: 'The award of the participant' })
  @IsUUID()
  award_id!: string;

  @ApiProperty({
    maxLength: 64,
    description:
      'Audience the participant claims; must be the ceremony audience',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  audience!: string;
}

export class TertiaryCancelRegistrationDto extends TertiaryIntentDto {}

export class TertiaryRecordAttendanceDto extends TertiaryIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  registration_id!: string;

  @ApiProperty({ enum: ATTENDANCE_STATUSES })
  @IsIn([...ATTENDANCE_STATUSES])
  status!: (typeof ATTENDANCE_STATUSES)[number];

  @ApiProperty({
    maxLength: 256,
    description: 'Attributable check-in evidence reference',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(256)
  checkin_evidence_ref!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'The attendance record this corrects',
  })
  @IsOptional()
  @IsUUID()
  supersedes_id?: string;

  @ApiPropertyOptional({
    maxLength: 1000,
    description: 'Required for a correction',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  correction_reason?: string;
}

export class TertiaryIssueCertificateDto extends TertiaryIntentDto {
  @ApiProperty({
    format: 'uuid',
    description: 'The authoritative award version to certify',
  })
  @IsUUID()
  award_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'The certificate this issue supersedes (a corrected award)',
  })
  @IsOptional()
  @IsUUID()
  supersedes_id?: string;
}

export class TertiaryRevokeCertificateDto extends TertiaryIntentDto {
  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

/** Public verification names the school it was issued under; it carries no credential. */
export class TertiaryCertificateVerificationQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  tenant_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

export class TertiaryInviteAlumniDto extends TertiaryIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  award_id!: string;

  @ApiProperty({ maxLength: 64 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  purpose!: string;

  @ApiProperty({ maxLength: 32 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  recipient_kind!: string;

  @ApiProperty({
    maxLength: 128,
    description: 'Opaque recipient reference (no contact detail)',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  recipient_ref!: string;

  @ApiProperty({ maxLength: 32 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  channel!: string;
}

export class TertiaryInvitationActionDto extends TertiaryIntentDto {}

export class TertiaryCeremonySchoolQueryDto extends TertiarySchoolDto {}
