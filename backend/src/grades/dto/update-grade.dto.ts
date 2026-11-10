import { ApiProperty, OmitType, PartialType } from '@nestjs/swagger';
import { IsDateString } from 'class-validator';
import { CreateGradeDto } from './create-grade.dto';

/**
 * Draft save (PATCH /grades/:id). `base_version` is REQUIRED (CTO answer 1,
 * FR-004): the grade updated_at the editor last read. A save against a changed
 * grade is refused with 409 GRADE.STALE_BASE_VERSION and nothing is written.
 */
export class UpdateGradeDto extends PartialType(
  OmitType(CreateGradeDto, ['base_version'] as const),
) {
  @ApiProperty({
    format: 'date-time',
    description:
      'The grade updated_at the editor last read (base version). Required. A save against a changed or missing grade is refused with 409 GRADE.STALE_BASE_VERSION and nothing is written.',
  })
  @IsDateString()
  base_version!: string;
}
