import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export const SUPERVISOR_ROLES = ['supervisor', 'co_supervisor'] as const;

/** Body for POST /university/research/:id/supervisors (FR-004 / FR-018 / US-77.2). */
export class AssignSupervisorDto {
  @ApiProperty({ description: 'Idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Staff member proposed as supervisor',
    format: 'uuid',
  })
  @IsUUID()
  supervisor_id!: string;

  @ApiProperty({ enum: SUPERVISOR_ROLES, description: 'Role being assigned' })
  @IsIn(SUPERVISOR_ROLES as readonly string[])
  role!: (typeof SUPERVISOR_ROLES)[number];

  @ApiProperty({
    description: 'Proposal version the approval examined (must be current)',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  proposal_version!: number;

  @ApiProperty({
    description: 'Reason recorded with the assignment',
    maxLength: 1000,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  reason!: string;
}
