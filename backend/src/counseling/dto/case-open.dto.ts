import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUUID, Matches } from 'class-validator';

/** Opening the one case for a referral (FR-004); the assignee is a school staff member. */
export class OpenCaseDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Staff principal assigned to the case',
  })
  @IsUUID()
  assignee_principal_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Request intent' })
  @IsUUID()
  intent_id!: string;
}

/** A case reassignment closes the prior interval and opens the new one (FR-007). */
export class ReassignCaseDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Current assignee (stale base otherwise)',
  })
  @IsUUID()
  from_principal_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'New assignee, a school staff member',
  })
  @IsUUID()
  to_principal_id!: string;

  @ApiProperty({
    example: 'PROFESSIONAL_LEFT',
    description: 'Closed reason code',
  })
  @IsString()
  @Matches(/^[A-Z][A-Z_]{2,39}$/)
  reason_code!: string;

  @ApiProperty({ format: 'uuid', description: 'Request intent' })
  @IsUUID()
  intent_id!: string;
}

export class CaseSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  referral_id!: string;

  @ApiProperty({ example: 'open' })
  state!: string;
}

export class CaseAssignmentDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  case_id!: string;

  @ApiProperty({ format: 'uuid' })
  professional_principal_id!: string;

  @ApiProperty({ format: 'date-time' })
  effective_from!: string;
}
