import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, IsUUID, Length } from 'class-validator';
import {
  EMPLOYMENT_CASE_ROLES,
  type EmploymentCaseRole,
} from '../employment-case-role.rules';

/**
 * Assign one case-level role on a protected complaint (feature-16 FR-020). The assignee
 * is conflict-checked at effect time; the reason is stored, never logged or returned.
 */
export class EmploymentCaseRoleAssignDto {
  @ApiProperty({
    description: 'User id of the principal who will hold the case role',
  })
  @IsUUID()
  principal_id!: string;

  @ApiProperty({ enum: EMPLOYMENT_CASE_ROLES })
  @IsIn(EMPLOYMENT_CASE_ROLES)
  role!: EmploymentCaseRole;

  @ApiProperty({
    description: 'Why this person is assigned; stored only, never logged',
    minLength: 1,
    maxLength: 500,
  })
  @IsString()
  @Length(1, 500)
  reason!: string;

  @ApiProperty({
    description:
      'Client-generated intent id; a replay returns the same assignment',
  })
  @IsUUID()
  intent_id!: string;
}

/** A case role as returned to the assigner: no reason text. */
export class EmploymentCaseRoleResultDto {
  @ApiProperty() id!: string;
  @ApiProperty() complaint_id!: string;
  @ApiProperty() principal_id!: string;
  @ApiProperty({ enum: EMPLOYMENT_CASE_ROLES }) role!: EmploymentCaseRole;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  revoked_at!: Date | null;
}
