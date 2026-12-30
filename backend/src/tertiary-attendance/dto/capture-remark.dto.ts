import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { TERTIARY_ATTENDANCE_INTENT_ID } from './capture-signal.dto';

/** Purpose and audience are approved-policy identifiers, never free text. */
export const TERTIARY_ATTENDANCE_REMARK_CLASS = /^[a-z][a-z0-9_.-]{0,63}$/;

/**
 * FR-007 / US-85.5: a remark is stored only for its approved purpose, audience and
 * retention; every write appends an attributable version. Clinical content is refused
 * unless a separately authorised sensitive field exists (none does in Release 1).
 */
export class TertiaryAttendanceCaptureRemarkDto {
  @ApiProperty({
    format: 'uuid',
    description: 'ADR-006 leaf school of the record',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    description: 'Approved purpose class',
    pattern: TERTIARY_ATTENDANCE_REMARK_CLASS.source,
  })
  @Matches(TERTIARY_ATTENDANCE_REMARK_CLASS)
  purpose!: string;

  @ApiProperty({
    description: 'Approved audience class',
    pattern: TERTIARY_ATTENDANCE_REMARK_CLASS.source,
  })
  @Matches(TERTIARY_ATTENDANCE_REMARK_CLASS)
  audience!: string;

  @ApiProperty({
    maxLength: 1000,
    description: 'Minimum necessary remark text',
  })
  @IsString()
  @Matches(/\S/, { message: 'text must not be blank' })
  @MaxLength(1000)
  text!: string;

  @ApiProperty({
    maximum: 2147483647,
    type: Number,
    nullable: true,
    minimum: 0,
    description:
      'Current remark version the writer saw; null when no remark exists yet',
  })
  @ValidateIf((o: { prior_version?: unknown }) => o.prior_version !== null)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  prior_version!: number | null;

  @ApiProperty({ pattern: TERTIARY_ATTENDANCE_INTENT_ID.source })
  @Matches(TERTIARY_ATTENDANCE_INTENT_ID)
  intent_id!: string;

  @ApiPropertyOptional({
    maxLength: 500,
    description:
      'Why the remark is corrected; required when prior_version is not null',
  })
  @ValidateIf((o: { prior_version?: unknown }) => o.prior_version !== null)
  @IsString()
  @Matches(/\S/, { message: 'correction_reason must not be blank' })
  @MaxLength(500)
  correction_reason?: string;
}

export class TertiaryAttendanceCaptureRemarkViewDto {
  @ApiProperty()
  purpose!: string;

  @ApiProperty()
  audience!: string;

  @ApiProperty()
  text!: string;

  @ApiProperty({ minimum: 1 })
  version!: number;

  @ApiProperty({
    minimum: 1,
    description: 'Approved retention for this purpose, in days',
  })
  retention_days!: number;

  @ApiProperty({
    format: 'uuid',
    description: 'Attributable author of this version',
  })
  author_id!: string;
}

export class TertiaryAttendanceCaptureRemarkResultDto {
  @ApiProperty({ format: 'uuid' })
  record_id!: string;

  @ApiProperty({
    description: 'False when the viewer may not read this purpose class',
  })
  visible!: boolean;

  @ApiProperty({ type: TertiaryAttendanceCaptureRemarkViewDto, nullable: true })
  remark!: TertiaryAttendanceCaptureRemarkViewDto | null;
}
