import { ApiProperty } from '@nestjs/swagger';
import type { Prisma } from '@prisma/client';
import { EmploymentRelationshipsStaffHireAccessDto } from '../staff-mutation-contract.helper';

/**
 * PATCH /staff/:id: the updated row projected through
 * STAFF_DIRECTORY_SCALAR_SELECT (staff-atomic-update.helper.ts).
 */
export class StaffUpdatedRecordResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) user_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  profile_id!: string | null;
  @ApiProperty() staff_number!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: Date;
}

/**
 * POST /staff: the created (or idempotently replayed) staff row and the
 * explicit no-access statement (US-17.2).
 */
export class StaffHireRecordResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) user_id!: string;
  @ApiProperty() staff_number!: string;
  @ApiProperty() employee_type!: string;
  @ApiProperty() designation!: string;
  @ApiProperty({ type: String, nullable: true }) department!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  date_of_birth!: Date | null;
  @ApiProperty() gender!: string;
  @ApiProperty({ type: String, nullable: true }) national_id!: string | null;
  @ApiProperty() phone!: string;
  @ApiProperty({ type: String, nullable: true })
  phone_secondary!: string | null;
  @ApiProperty({ type: String, nullable: true }) address!: string | null;
  @ApiProperty({ type: String, nullable: true })
  emergency_contact_name!: string | null;
  @ApiProperty({ type: String, nullable: true })
  emergency_contact_phone!: string | null;
  @ApiProperty({ type: String, nullable: true })
  emergency_contact_relationship!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) hire_date!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  probation_end_date!: Date | null;
  @ApiProperty() employment_status!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  contract_end_date!: Date | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  resignation_date!: Date | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  termination_date!: Date | null;
  @ApiProperty({ type: String, nullable: true })
  termination_reason!: string | null;
  @ApiProperty({
    description: 'Stored qualifications JSON',
    nullable: true,
    oneOf: [
      { type: 'object' },
      { type: 'array', items: {} },
      { type: 'string' },
      { type: 'number' },
      { type: 'boolean' },
    ],
  })
  qualifications!: Prisma.JsonValue | null;
  @ApiProperty({ type: String, nullable: true }) tsc_number!: string | null;
  @ApiProperty({ type: String, nullable: true }) bank_name!: string | null;
  @ApiProperty({ type: String, nullable: true })
  bank_account_number!: string | null;
  @ApiProperty({ type: String, nullable: true }) bank_branch!: string | null;
  @ApiProperty({ type: String, nullable: true }) tax_pin!: string | null;
  @ApiProperty({ type: String, nullable: true }) nssf_number!: string | null;
  @ApiProperty({ type: String, nullable: true }) nhif_number!: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    example: '45000.00',
    description: 'Exact decimal string',
  })
  salary!: Prisma.Decimal | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  deleted_at!: Date | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  profile_id!: string | null;
  // Lazy: the contract helper imports this file for its decorators.
  @ApiProperty({ type: () => EmploymentRelationshipsStaffHireAccessDto })
  access!: EmploymentRelationshipsStaffHireAccessDto;
}
