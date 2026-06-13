import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateTeacherAssessmentDto } from './create-teacher-assessment.dto';

describe('CreateTeacherAssessmentDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(CreateTeacherAssessmentDto, {
      title: 'Quiz 1',
      type: 'quiz',
      class_id: 'c1',
      subject_id: 's1',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should validate with optional fields', async () => {
    const { plainToInstance } = require('class-transformer');
    const { validate } = require('class-validator');
    const {
      CreateTeacherAssessmentDto,
    } = require('./create-teacher-assessment.dto');
    const dto = plainToInstance(CreateTeacherAssessmentDto, {
      name: 'Q1',
      type: 'quiz',
      max_marks: 100,
    });
    await validate(dto);
  });

  it('passes with an integer max_marks', async () => {
    const dto = plainToInstance(CreateTeacherAssessmentDto, {
      title: 'Quiz 1',
      type: 'quiz',
      class_id: 'c1',
      subject_id: 's1',
      max_marks: 50,
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'max_marks')).toHaveLength(0);
  });

  // R14-08 (sibling): max_marks maps to assessments.max_marks (Int column).
  // A fractional value must be rejected by @IsInt before it reaches the Int
  // column / the @IsInt grade-write path.
  it('rejects a fractional max_marks (e.g. 7.5)', async () => {
    const dto = plainToInstance(CreateTeacherAssessmentDto, {
      title: 'Quiz 1',
      type: 'quiz',
      class_id: 'c1',
      subject_id: 's1',
      max_marks: 7.5,
    });
    const errors = await validate(dto);
    const marksError = errors.find((e) => e.property === 'max_marks');
    expect(marksError).toBeDefined();
    expect(marksError?.constraints).toHaveProperty('isInt');
  });
});
