import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class TeacherMaterialSubjectDto {
  @ApiProperty() name!: string;
}

/** Published shape of one teacher material joined to course info. */
export class TeacherMaterialWithCourseResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() title!: string;
  @ApiPropertyOptional() description?: string;
  @ApiProperty({
    nullable: true,
    type: String,
    description: 'Always null: the stored key never leaves the backend',
  })
  file_url!: null;
  @ApiProperty() has_file!: boolean;
  @ApiProperty({ nullable: true, type: String }) external_url!: string | null;
  @ApiPropertyOptional({ description: 'The material_type of the row' })
  file_type?: string;
  @ApiPropertyOptional({ format: 'date-time' }) created_at?: string;
  @ApiPropertyOptional({ type: TeacherMaterialSubjectDto })
  subjects?: TeacherMaterialSubjectDto;
  @ApiPropertyOptional({ format: 'uuid' }) course_id?: string;
  @ApiPropertyOptional() course_name?: string;
}
