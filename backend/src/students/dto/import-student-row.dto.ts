import { ApiProperty, OmitType } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { CreateStudentDto } from './create-student.dto';

export class ImportStudentRowDto extends OmitType(CreateStudentDto, [
  'organization_id',
] as const) {
  @ApiProperty({
    description: 'Authorized organization receiving the imported student',
    format: 'uuid',
  })
  @IsUUID()
  organization_id!: string;
}
