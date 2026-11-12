import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  IsDateString,
  IsIn,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { type AppRole, getStaffRoles } from '../../auth/app-roles';
import { StaffV1DataClass } from './staff-v1-data-class.validator';

/**
 * Feature 17 FR-017: while FIRST_SCHOOL_PORTAL_V1 is active only the section 5
 * staff-account class (name, work email, role grant, school assignment) is
 * admissible. Every other property below stays declared for existing callers
 * but is rejected with 400 STAFF.DATA_CLASS.NOT_ADMITTED when present, unless
 * the signed profile's data-class table admits it.
 */
@StaffV1DataClass('create')
export class CreateStaffDto {
  @ApiProperty({
    description: 'Full name of the staff member',
    example: 'Jane Doe',
    maxLength: 255,
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  fullName!: string;

  @ApiProperty({ description: 'Email address', example: 'jane.doe@school.edu' })
  @IsNotEmpty()
  @IsEmail()
  email!: string;

  @ApiProperty({
    description:
      'Requested staff role label recorded on the hiring audit only; hiring grants no role or capability (FR-013) — access is issued separately',
    enum: getStaffRoles(),
    example: 'teacher',
  })
  @IsNotEmpty()
  @IsString()
  @IsIn(getStaffRoles())
  role!: AppRole;

  @ApiPropertyOptional({
    description:
      'Organization receiving the staff member; defaults to the creator profile organization',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  organizationId?: string;

  @ApiPropertyOptional({
    description: 'Phone number',
    example: '+254712345678',
    maxLength: 20,
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @ApiPropertyOptional({
    description: 'Staff number / employee ID',
    example: 'STF-001',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  staffNumber?: string;

  @ApiPropertyOptional({
    description: 'UUID of the department',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @ApiPropertyOptional({
    description: 'Department name supplied by CSV import workflows',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  department?: string;

  @ApiPropertyOptional({
    description:
      'Date of hire (ISO 8601). Not collected under FIRST_SCHOOL_PORTAL_V1 (rejected when present)',
    example: '2025-01-15',
  })
  @IsOptional()
  @IsDateString()
  hireDate?: string;

  @ApiPropertyOptional({
    description: 'Job designation / title',
    example: 'Senior Teacher',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  designation?: string;

  @ApiPropertyOptional({
    description: 'Type of employment',
    example: 'full_time',
    enum: ['full_time', 'part_time', 'contract', 'intern', 'consultant'],
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  @IsIn(['full_time', 'part_time', 'contract', 'intern', 'consultant'])
  employeeType?: string;

  @ApiPropertyOptional({
    description: 'Date of birth (ISO 8601)',
    example: '1990-05-20',
  })
  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @ApiPropertyOptional({
    description: 'Gender',
    example: 'female',
    maxLength: 20,
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  gender?: string;
}
