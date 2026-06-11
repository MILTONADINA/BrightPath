import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

/**
 * Body for POST /tvet/competency-units/assign.
 * Field names match the portal contract (tvet/equipment-and-workload.ts):
 * `{ unitId, instructorId }`.
 */
export class AssignCompetencyInstructorDto {
  @ApiProperty({ description: 'Competency unit ID', format: 'uuid' })
  @IsUUID()
  unitId!: string;

  @ApiProperty({ description: 'Instructor (staff) ID', format: 'uuid' })
  @IsUUID()
  instructorId!: string;
}
