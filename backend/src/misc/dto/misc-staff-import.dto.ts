import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { APP_ROLES, type AppRole, getStaffRoles } from '../../auth/app-roles';

/** Query for the duplicate-email check. */
export class StaffImportCheckEmailDto {
  @ApiProperty({ description: 'Email to check for an existing profile' })
  @IsEmail()
  @MaxLength(255)
  email!: string;
}

/** Query for the duplicate-employee-number check. */
export class StaffImportCheckEmployeeNumberDto {
  @ApiProperty({
    description: 'Employee/staff number to check for a duplicate',
  })
  @IsString()
  @MaxLength(100)
  employeeNumber!: string;
}

/**
 * Create a profile + auth user for a staff-import row. The target tenant and
 * the new user id are ALWAYS derived server-side (tenant from req.user.sub,
 * id from the freshly provisioned Supabase auth user). The client-supplied
 * `id` and `tenant_id` are intentionally ignored — keeping them optional only
 * for backward compatibility with the existing portal payload (IDOR guard).
 */
export class StaffImportProfileDto {
  @ApiPropertyOptional({ enum: getStaffRoles(), default: APP_ROLES.TEACHER })
  @IsOptional()
  @IsIn(getStaffRoles())
  role?: AppRole;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'IGNORED — the server provisions the auth user and returns the real id.',
  })
  @IsOptional()
  @IsUUID()
  id?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'IGNORED — tenant is derived from the authenticated caller.',
  })
  @IsOptional()
  @IsUUID()
  tenant_id?: string;

  @ApiProperty({ description: 'Full name of the staff member' })
  @IsString()
  @MaxLength(255)
  full_name!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Organization/school id',
  })
  @IsOptional()
  @IsUUID()
  school_id?: string;

  @ApiPropertyOptional({ description: 'Email address' })
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string;

  @ApiPropertyOptional({ description: 'Phone number' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @ApiPropertyOptional({ description: 'Date of birth (ISO date)' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  date_of_birth?: string;

  @ApiPropertyOptional({ description: 'Gender' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  gender?: string;
}

/**
 * Create the staff (HR) record for an already-provisioned import profile.
 * `profileId` is the server-provisioned user id returned by the `profile`
 * endpoint; the staff row's user_id/profile_id are stamped from it so the
 * imported person — not the importing admin — owns the record. Tenant is
 * always derived from req.user.sub (IDOR guard).
 */
export class StaffImportStaffRecordDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Server-provisioned profile/user id from the profile step',
  })
  @IsUUID()
  profileId!: string;

  @ApiPropertyOptional({ description: 'Employee/staff number' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  employeeNumber?: string;

  @ApiPropertyOptional({ description: 'Free-text department name' })
  @IsOptional()
  @IsString()
  // INV-CONTRACT-007: both import branches write staff.department VARCHAR(50);
  // rejecting at the DTO keeps an overlong CSV cell a field-level 400.
  @MaxLength(50)
  department?: string;

  @ApiPropertyOptional({ description: 'Specialization / subject area' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  specialization?: string;

  @ApiPropertyOptional({ description: 'Highest qualification' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  qualification?: string;

  @ApiPropertyOptional({ description: 'Date of hire (ISO date)' })
  @IsOptional()
  @IsDateString()
  hireDate?: string;
}

/** Assign a staff member as class teacher of an exact active class section. */
export class StaffImportAssignClassTeacherDto {
  @ApiProperty({ format: 'uuid', description: 'Exact class section id' })
  @IsUUID()
  classSectionId!: string;

  @ApiProperty({ format: 'uuid', description: 'Teacher (profile/user) id' })
  @IsUUID()
  teacherId!: string;
}

/** Assign a staff member as HOD of a named department. */
export class StaffImportAssignHodDto {
  @ApiProperty({ description: 'Department name to resolve' })
  @IsString()
  @MaxLength(255)
  departmentName!: string;

  @ApiProperty({ format: 'uuid', description: 'HOD (profile/user) id' })
  @IsUUID()
  hodId!: string;
}
