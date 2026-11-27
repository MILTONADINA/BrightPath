import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsUUID } from 'class-validator';

/**
 * FR-009 / US-85.8 biometric DTOs. These routes always deny until every
 * prerequisite is approved. No DTO here has a template, embedding or image field:
 * with the global whitelist + forbidNonWhitelisted pipe, any such key is refused
 * as a non-whitelisted property, so a raw template can never enter a payload.
 */
export class TertiaryAttendanceBiometricEnrolmentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  learner_id!: string;
}

export class TertiaryAttendanceBiometricMatchDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  session_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  learner_id!: string;

  @ApiProperty({
    description:
      'Device-reported match result; evidence only, never a decision',
  })
  @IsBoolean()
  matched!: boolean;
}

export class TertiaryAttendanceBiometricDeniedDetailsDto {
  @ApiProperty({
    type: [String],
    description: 'Every unapproved prerequisite decision, named',
    example: ['legalBasis', 'necessityProportionality'],
  })
  missing!: string[];
}

export class TertiaryAttendanceBiometricDeniedDto {
  @ApiProperty({
    example: 'TERTIARY_ATTENDANCE_BIOMETRIC_PREREQUISITE_MISSING',
  })
  code!: string;

  @ApiProperty()
  message!: string;

  @ApiProperty({ type: TertiaryAttendanceBiometricDeniedDetailsDto })
  details!: TertiaryAttendanceBiometricDeniedDetailsDto;
}

/** Shape an enrolment would return once approved; never returned while disabled. */
export class TertiaryAttendanceBiometricEnrolmentViewDto {
  @ApiProperty({ format: 'uuid' })
  enrolment_id!: string;
}

/** Shape a match would return once approved: separate evidence, never a commit. */
export class TertiaryAttendanceBiometricMatchViewDto {
  @ApiProperty({ type: Boolean, example: false })
  commits_attendance!: false;

  @ApiProperty()
  retain_evidence!: boolean;

  @ApiProperty()
  reject!: boolean;

  @ApiProperty({ type: String, nullable: true })
  reason!: string | null;
}
