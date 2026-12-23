/** Feature 31 FR-047: the choices for assigning a class subject teacher. */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class AssignOptionsQueryDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'next_cursor of the previous page',
  })
  @IsOptional()
  @IsUUID()
  after?: string;
}

export class AssignTeacherChoicesQueryDto extends AssignOptionsQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  class_section_id!: string;
}

export class AssignableSectionDto {
  @ApiProperty({ format: 'uuid', description: 'The classId the write takes' })
  classId!: string;
  @ApiProperty() sectionName!: string;
  @ApiProperty({ type: String, nullable: true }) className!: string | null;
}

export class AssignableSubjectDto {
  @ApiProperty({ format: 'uuid' }) subjectId!: string;
  @ApiProperty() name!: string;
  @ApiProperty() code!: string;
}

export class AssignableTeacherDto {
  @ApiProperty({ format: 'uuid', description: 'The userId the write takes' })
  userId!: string;
  @ApiProperty() displayName!: string;
}

export class ClassSubjectAssignmentDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) classId!: string;
  @ApiProperty() sectionName!: string;
  @ApiProperty({ type: String, nullable: true }) className!: string | null;
  @ApiProperty({ format: 'uuid' }) subjectId!: string;
  @ApiProperty() subjectName!: string;
  @ApiProperty({ format: 'uuid' }) userId!: string;
  @ApiProperty() displayName!: string;
}

export class AssignableSectionPageDto {
  @ApiProperty({ type: [AssignableSectionDto] })
  items!: AssignableSectionDto[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

export class AssignableSubjectPageDto {
  @ApiProperty({ type: [AssignableSubjectDto] })
  items!: AssignableSubjectDto[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

export class AssignableTeacherPageDto {
  @ApiProperty({ type: [AssignableTeacherDto] })
  items!: AssignableTeacherDto[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

export class ClassSubjectAssignmentPageDto {
  @ApiProperty({ type: [ClassSubjectAssignmentDto] })
  items!: ClassSubjectAssignmentDto[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}
