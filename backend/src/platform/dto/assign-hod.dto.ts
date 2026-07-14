import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

/**
 * Body for POST /platform/hod-audit/assign — bind an orphaned HOD-role user to a
 * department. Both ids are validated UUIDs; tenant ownership of the department
 * and tenant membership of the HOD user are re-asserted server-side.
 */
export class AssignHodDto {
  @ApiProperty({ format: 'uuid', description: 'HOD-role user id to assign' })
  @IsUUID()
  hodId!: string;

  @ApiProperty({ format: 'uuid', description: 'Target department id' })
  @IsUUID()
  departmentId!: string;
}
