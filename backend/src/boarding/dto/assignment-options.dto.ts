import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsUUID } from 'class-validator';
import { DutyAssignmentListQueryDto } from './assignment-decision.dto';
import { DutyAssignmentPageMetaDto } from './assignment-response.dto';

export const ASSIGNMENT_OPTION_KINDS = [
  'staff',
  'dormitory',
  'employment',
  'department',
  'class',
  'subject',
] as const;

export class AssignmentOptionsQueryDto extends DutyAssignmentListQueryDto {
  @ApiProperty({ enum: ASSIGNMENT_OPTION_KINDS })
  @IsIn(ASSIGNMENT_OPTION_KINDS)
  kind!: (typeof ASSIGNMENT_OPTION_KINDS)[number];

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Needed for department, class and subject',
  })
  @IsOptional()
  @IsUUID()
  employment_id?: string;
}

export class AssignmentOptionDto {
  @ApiProperty({ format: 'uuid', description: 'Page key' })
  id!: string;

  @ApiProperty({ format: 'uuid', description: 'What a decision sends' })
  value!: string;

  @ApiProperty()
  label!: string;
}

export class AssignmentOptionPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  paging_mode!: 'LIVE_KEYSET';

  @ApiProperty({ type: [AssignmentOptionDto] })
  data!: AssignmentOptionDto[];

  @ApiProperty({ type: DutyAssignmentPageMetaDto })
  meta!: DutyAssignmentPageMetaDto;
}
