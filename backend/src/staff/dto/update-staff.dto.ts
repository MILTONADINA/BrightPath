import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsDateString,
  IsIn,
  MaxLength,
  Matches,
} from 'class-validator';

/**
 * UpdateStaffDto — realigned to the REAL `staff` table columns the portal edits
 * (apps/portal/src/lib/api/staff/crud.ts: updateStaff() PATCHes Partial<Staff>;
 * deleteStaff() PATCHes { employment_status, termination_date }).
 *
 * The previous shape whitelisted profile-only fields (first_name/last_name/email/
 * job_title/department_id/is_teaching_staff/date_of_joining) that are NOT staff
 * columns and omitted the real ones — so every edit/terminate either 400'd
 * (forbidNonWhitelisted on the real columns the portal sends) or 500'd
 * (Unknown-argument on the phantom fields). Name/email/phone for the directory
 * live on `profiles`, NOT staff, and are not sent through this endpoint, so they
 * are intentionally absent here.
 */
export class UpdateStaffDto {
  @ApiPropertyOptional({
    description: 'Job designation / title',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  designation?: string;

  @ApiPropertyOptional({
    description: 'Type of employment',
    enum: ['full_time', 'part_time', 'contract', 'intern', 'consultant'],
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  @IsIn(['full_time', 'part_time', 'contract', 'intern', 'consultant'])
  employee_type?: string;

  @ApiPropertyOptional({ description: 'Department name', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  department?: string;

  @ApiPropertyOptional({ description: 'Gender', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  gender?: string;

  @ApiPropertyOptional({ description: 'National ID number', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  national_id?: string;

  @ApiPropertyOptional({ description: 'Phone number', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @ApiPropertyOptional({ description: 'Secondary phone number', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone_secondary?: string;

  @ApiPropertyOptional({ description: 'Physical address' })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({
    description: 'Emergency contact name',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  emergency_contact_name?: string;

  @ApiPropertyOptional({
    description: 'Emergency contact phone',
    maxLength: 20,
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  emergency_contact_phone?: string;

  @ApiPropertyOptional({
    description: 'Emergency contact relationship',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  emergency_contact_relationship?: string;

  @ApiPropertyOptional({ description: 'Date of birth (ISO 8601)' })
  @IsOptional()
  @IsDateString()
  date_of_birth?: string;

  @ApiPropertyOptional({ description: 'Date of hire (ISO 8601)' })
  @IsOptional()
  @IsDateString()
  hire_date?: string;

  @ApiPropertyOptional({ description: 'Probation end date (ISO 8601)' })
  @IsOptional()
  @IsDateString()
  probation_end_date?: string;

  @ApiPropertyOptional({
    description: 'Employment status',
    enum: ['active', 'on_leave', 'suspended', 'terminated', 'probation'],
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  @IsIn(['active', 'on_leave', 'suspended', 'terminated', 'probation'])
  employment_status?: string;

  @ApiPropertyOptional({ description: 'Contract end date (ISO 8601)' })
  @IsOptional()
  @IsDateString()
  contract_end_date?: string;

  @ApiPropertyOptional({ description: 'Resignation date (ISO 8601)' })
  @IsOptional()
  @IsDateString()
  resignation_date?: string;

  @ApiPropertyOptional({ description: 'Termination date (ISO 8601)' })
  @IsOptional()
  @IsDateString()
  termination_date?: string;

  @ApiPropertyOptional({ description: 'Termination reason' })
  @IsOptional()
  @IsString()
  termination_reason?: string;

  @ApiPropertyOptional({ description: 'TSC number', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  tsc_number?: string;

  @ApiPropertyOptional({ description: 'Bank name', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  bank_name?: string;

  @ApiPropertyOptional({ description: 'Bank account number', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  bank_account_number?: string;

  @ApiPropertyOptional({ description: 'Bank branch', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  bank_branch?: string;

  @ApiPropertyOptional({ description: 'Tax PIN', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  tax_pin?: string;

  @ApiPropertyOptional({ description: 'NSSF number', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  nssf_number?: string;

  @ApiPropertyOptional({ description: 'NHIF number', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  nhif_number?: string;

  @ApiPropertyOptional({
    description:
      'DEPRECATED (removed in the contract step): compensation is an ' +
      'effective-dated version, never an overwritten field. Legacy salary uses an exact Decimal(15,2) string. Change it with ' +
      'POST /staff/{id}/employment-terms (expected_version, compensation_ref).',
    deprecated: true,
    type: String,
    pattern: '^(?:0|[1-9]\\d{0,12})\\.\\d{2}$',
    example: '85000.00',
  })
  @IsOptional()
  @IsString()
  @Matches(/^(?:0|[1-9]\d{0,12})\.\d{2}$/)
  salary?: string;
}
