import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateAssessmentDto, AssessmentType } from './create-assessment.dto';

/**
 * Adjudication repro (cycle-1 r4 low, NEW-CLAUSE). weight is stored in
 * assessments.weight Decimal(5,2) but its validator is @IsNumber() without
 * maxDecimalPlaces, unlike passing_marks in the same DTO.
 */
const baseValid = {
  tenant_id: '11111111-1111-4111-8111-111111111111',
  name: 'Midterm',
  type: AssessmentType.EXAM,
  subject_id: '22222222-2222-4222-8222-222222222222',
  class_section_id: '33333333-3333-4333-8333-333333333333',
  term_id: '44444444-4444-4444-8444-444444444444',
  course_id: '55555555-5555-4555-8555-555555555555',
};

describe('CreateAssessmentDto weight precision (repro)', () => {
  it('rejects a weight with more than two decimal places', async () => {
    const dto = plainToInstance(CreateAssessmentDto, {
      ...baseValid,
      total_marks: 100,
      weight: 12.345,
    });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toContain('weight');
  });
});
