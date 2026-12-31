import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsUUID } from 'class-validator';
import { AssignmentDecisionDto } from '../../boarding/dto/assignment-decision.dto';

export class HrAssignmentDecisionDto extends AssignmentDecisionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  employment_id!: string;

  @ApiProperty({
    enum: ['department', 'class', 'subject', 'job'],
    description:
      'job remains explicitly unavailable pending an authoritative position source',
  })
  @IsIn(['department', 'class', 'subject', 'job'])
  kind!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  target_id!: string;
}
