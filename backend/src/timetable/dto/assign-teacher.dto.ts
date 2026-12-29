// Its own file: the assignment controller imports no offset paging (INV-VERIFY-202).
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class AssignTeacherDto {
  @ApiProperty({ description: 'Teacher user ID', format: 'uuid' })
  @IsUUID()
  userId!: string;

  @ApiProperty({ description: 'Subject ID', format: 'uuid' })
  @IsUUID()
  subjectId!: string;

  @ApiProperty({ description: 'Class ID', format: 'uuid' })
  @IsUUID()
  classId!: string;

  @ApiPropertyOptional({
    description: 'Timetable ID (if targeting specific timetable)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  timetableId?: string;
}
