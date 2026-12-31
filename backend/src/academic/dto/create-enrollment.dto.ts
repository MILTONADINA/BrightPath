import { CanonicalUuid } from '../../common/validation/canonical-uuid';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

/**
 * Body for creating an initial class-placement record
 * (POST /academic/enrollment). Mirrors the portal CreateEnrollmentData shape
 * (apps/portal/src/lib/enrollmentHistory.ts). Writes a row into
 * enrollment_history; tenant is resolved from the JWT, never the client.
 * Its qualified class name keeps Swagger from substituting the separate
 * class-section enrollment schema and omitting class_id.
 */
export class AcademicCreateEnrollmentDto {
  @ApiProperty({ description: 'Student id', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({
    description: 'Class id the student is placed into',
    format: 'uuid',
  })
  @CanonicalUuid()
  @IsUUID()
  class_id!: string;

  @ApiPropertyOptional({
    description: 'Enrollment timestamp (ISO-8601); defaults to now',
  })
  @IsOptional()
  @IsDateString()
  enrolled_at?: string;

  @ApiPropertyOptional({
    description: 'Whether this placement is a repeat year',
  })
  @IsOptional()
  @IsBoolean()
  is_repeat?: boolean;

  @ApiPropertyOptional({ description: 'Whether this placement is a transfer' })
  @IsOptional()
  @IsBoolean()
  is_transfer?: boolean;

  @ApiPropertyOptional({
    description: 'Source class id when this placement is a transfer',
    format: 'uuid',
  })
  @IsOptional()
  @CanonicalUuid()
  @IsUUID()
  transfer_from_class_id?: string;

  // enrollment_history.house is a nullable unbounded text column; cap the input
  // defensively so a runaway value is rejected with a clean 400.
  @ApiPropertyOptional({
    description: 'House / dormitory assignment',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  house?: string;
}
