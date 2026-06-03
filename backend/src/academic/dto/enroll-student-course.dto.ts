import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class EnrollStudentCourseDto {
  @ApiProperty({ description: 'Student ID' })
  @IsUUID('4')
  studentId!: string;

  @ApiProperty({ description: 'Course ID' })
  @IsUUID('4')
  courseId!: string;
}
