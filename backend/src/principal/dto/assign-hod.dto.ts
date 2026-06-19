import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID, IsString, IsOptional, MaxLength } from 'class-validator';

/**
 * Body for POST /principal/assign-hod (HOD audit & migration tool). The reason
 * is captured for the audit trail but is not persisted on hod_assignments.
 */
export class AssignHodDto {
  @ApiProperty({ description: 'Department to assign the HOD to.' })
  @IsUUID('4')
  department_id!: string;

  @ApiProperty({ description: 'User to make Head of Department.' })
  @IsUUID('4')
  hod_id!: string;

  @ApiPropertyOptional({
    description: 'Reason for the assignment (audit only).',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
