import { PartialType } from '@nestjs/swagger';
import { CreateGradeDto } from './create-grade.dto';

/**
 * Draft save (PATCH /grades/:id). `base_version` is inherited from
 * CreateGradeDto: the grade updated_at the editor last read. A save against a
 * changed grade is refused with 409 GRADE.STALE_BASE_VERSION and nothing is written.
 */
export class UpdateGradeDto extends PartialType(CreateGradeDto) {}
