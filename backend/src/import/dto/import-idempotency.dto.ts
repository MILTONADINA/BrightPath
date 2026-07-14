import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

/** Existence check for a staff member by email and/or employee number. */
export class CheckStaffQueryDto {
  @ApiPropertyOptional({
    description: 'Email to check for an existing staff profile',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  email?: string;

  @ApiPropertyOptional({ description: 'Employee (staff) number to check' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  employeeNumber?: string;
}

/** Existence check for a student by admission number. */
export class CheckStudentQueryDto {
  @ApiPropertyOptional({ description: 'Admission number (natural key)' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  admissionNumber?: string;

  /**
   * Accepted for backward compatibility with the portal caller but IGNORED for
   * scoping — the tenant is always resolved from the caller's JWT.
   */
  @ApiPropertyOptional({ description: 'Ignored — tenant resolved from JWT' })
  @IsOptional()
  @IsUUID()
  tenantId?: string;
}
