import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

/**
 * Body for POST /grades/students/:studentId/enrollments. The qualified name
 * prevents Swagger from publishing class-section fields instead of courseId.
 */
export class GradesCreateEnrollmentDto {
  @ApiProperty({
    description: 'Course to enrol the student in',
    format: 'uuid',
  })
  @IsUUID()
  courseId!: string;

  @ApiPropertyOptional({
    description: 'Semester/term to enrol under (validated against the tenant)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  termId?: string;
}
