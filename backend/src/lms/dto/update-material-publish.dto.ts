import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

/**
 * Body for PATCH /lms/materials/:id — toggle a course material's published
 * state. The portal sends a simple boolean; the controller maps it onto the
 * `visibility` column (published → 'students_only', unpublished → 'draft')
 * since course_materials has no dedicated is_published flag.
 */
export class UpdateMaterialPublishDto {
  @ApiProperty({
    description:
      'Whether the material is published (visible to students) or kept as a draft.',
    example: true,
  })
  @IsBoolean()
  isPublished!: boolean;
}
