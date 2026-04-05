import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateTeacherAssessmentDto } from './create-teacher-assessment.dto';

describe('CreateTeacherAssessmentDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(CreateTeacherAssessmentDto, {
      title: 'Quiz 1', type: 'quiz', class_id: 'c1', subject_id: 's1',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});
