import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  ArrayMinSize,
  ArrayMaxSize,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

// ============ HOUSEHOLD STUDENTS ============

export class LinkHouseholdStudentDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Student to link to the household',
  })
  @IsUUID()
  studentId!: string;
}

// ============ TVET EQUIPMENT MAINTENANCE ============

export class LogEquipmentMaintenanceDto {
  @ApiProperty({ description: 'Maintenance notes' })
  @IsString()
  @MaxLength(2000)
  notes!: string;
}

export class CreateTvetEquipmentDto {
  @ApiProperty({ description: 'Equipment name' })
  @IsString()
  @MaxLength(200)
  name!: string;

  @ApiProperty({ description: 'Asset code' })
  @IsString()
  @MaxLength(100)
  asset_code!: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Workshop id' })
  @IsOptional()
  @IsUUID()
  workshop_id?: string;

  @ApiPropertyOptional({ description: 'Operational status' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;
}

export class TvetEquipmentQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  workshopId?: string;
}

// ============ COURSE UNIT IMPORT ============

export class CourseUnitImportRowDto {
  @ApiProperty({ description: 'Course code to resolve the unit against' })
  @IsString()
  @MaxLength(50)
  course_code!: string;

  @ApiProperty({ description: 'Unit code' })
  @IsString()
  @MaxLength(50)
  unit_code!: string;

  @ApiProperty({ description: 'Unit name' })
  @IsString()
  @MaxLength(200)
  unit_name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  // INV-CONTRACT-007 / INV-VERIFY-013: course_units.credits is int4; a bad
  // import row must 400 instead of being reported as a generic row failure.
  @Max(10_000)
  credits?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  // course_units.order_number is int4; keep the batch writer bounded too.
  @Max(100_000)
  order_number?: number;
}

export class ImportCourseUnitsDto {
  // F-020: cap the import batch at 500 rows (matching the CSV batch size) so one
  // request cannot run thousands of per-row creates; require at least one row.
  @ApiProperty({ type: [CourseUnitImportRowDto], minItems: 1, maxItems: 500 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500, { message: 'units cannot exceed 500 rows per import' })
  @ValidateNested({ each: true })
  @Type(() => CourseUnitImportRowDto)
  units!: CourseUnitImportRowDto[];
}

// ============ AUTH OTP PHONE VERIFICATION ============
// NOTE (audit MED auth-control-bypass): MarkPhoneVerifiedDto was removed along
// with the POST /auth/otp/mark-phone-verified route. phone_verified_at is now
// stamped solely by POST /auth/otp/verify after a real OTP challenge.verify().

/**
 * Request an SMS OTP for the caller's OWN phone. The caller is always
 * req.user.sub (never a client-supplied id, audit F-002); only the phone to
 * challenge is accepted from the body.
 */
export class SendPhoneOtpDto {
  @ApiProperty({ description: 'Phone number to send the OTP to (E.164)' })
  @IsString()
  @MaxLength(20)
  phone!: string;
}

/** Verify an SMS OTP the caller received. */
export class VerifyPhoneOtpDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Verification row id returned by /auth/otp/send. If omitted, the latest unexpired challenge for the caller is used.',
  })
  @IsOptional()
  @IsUUID()
  verificationId?: string;

  @ApiProperty({ description: '6-digit numeric code received via SMS' })
  @IsString()
  @MaxLength(6)
  code!: string;
}
