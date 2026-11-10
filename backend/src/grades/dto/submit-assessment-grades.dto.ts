import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsUUID } from 'class-validator';

/**
 * Submit one assessment's grade draft to the configured next review state
 * (BP-GRADE-SUBMIT-001, FR-006, CTO answer 3). Both base fields name the versions
 * the teacher reviewed: the assessment updated_at and the latest grade updated_at.
 * A change to either since the reviewed version refuses the submit.
 *
 * `intent_id` is the client's explicit intent for this one submit. It must equal
 * the `Idempotency-Key` header, which the global IdempotencyInterceptor reserves:
 * a replay with the same id and body returns the first committed response.
 */
export class SubmitAssessmentGradesDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Client intent id for this submit. Must equal the Idempotency-Key header. A replay with the same id returns the first committed response; the same id with a different body is refused by the idempotency layer.',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    format: 'date-time',
    description:
      'The assessment updated_at the teacher reviewed (assessment version). Required. A changed assessment is refused with 409 GRADE.STALE_BASE_VERSION.',
  })
  @IsDateString()
  base_version!: string;

  @ApiProperty({
    format: 'date-time',
    description:
      'The latest updated_at across the assessment grades the teacher reviewed (grade version). Required. A changed grade is refused with 409 GRADE.STALE_BASE_VERSION.',
  })
  @IsDateString()
  grades_base_version!: string;
}
