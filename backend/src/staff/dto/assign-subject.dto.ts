import { IsUUID, IsBoolean, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AssignSubjectDto {
  @ApiProperty({ description: 'Staff member identifier', format: 'uuid' })
  @IsUUID('4')
  staffId!: string;

  @ApiProperty({ description: 'Subject identifier', format: 'uuid' })
  @IsUUID('4')
  subjectId!: string;

  @ApiProperty({ description: 'Class identifier', format: 'uuid' })
  @IsUUID('4')
  classId!: string;

  @ApiProperty({ description: 'Academic year identifier', format: 'uuid' })
  @IsUUID('4')
  academicYearId!: string;

  @ApiPropertyOptional({
    description: 'Whether the staff member is the class teacher',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  isClassTeacher?: boolean;
}
