import { PartialType } from '@nestjs/swagger';
import { GradesCreateAssessmentDto } from './create-assessment.dto';

// Without a qualified name, Swagger published the assessments module's update
// fields instead of this grades module's max_marks/class_id payload.
export class GradesUpdateAssessmentDto extends PartialType(
  GradesCreateAssessmentDto,
) {}
