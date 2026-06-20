import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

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

/** Assign a staff member as class teacher of a named class section. */
export class StaffImportAssignClassTeacherDto {
  @ApiProperty({ description: 'Class section name to resolve' })
  @IsString()
  @MaxLength(100)
  className!: string;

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
