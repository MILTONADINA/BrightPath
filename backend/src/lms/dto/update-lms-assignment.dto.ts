import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { CreateLmsAssignmentDto } from './create-lms-assignment.dto';

/**
 * Body for PATCH /lms/assignments/:id. Every field is optional. A draft is edited in
 * place (optionally compare-and-set on `base_version`); a published assignment is
 * never edited, its terms change through a reasoned superseding extension.
 */
export class UpdateLmsAssignmentDto extends PartialType(
  CreateLmsAssignmentDto,
) {
  @ApiPropertyOptional({
    maximum: 2147483647,
    minimum: 1,
    description: 'Compare-and-set against the draft assignment_version.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version?: number;
}
