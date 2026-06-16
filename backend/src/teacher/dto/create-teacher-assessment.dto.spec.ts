import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateTeacherAssessmentDto } from './create-teacher-assessment.dto';

const CLASS_ID = '11111111-1111-4111-8111-111111111111';
const SUBJECT_ID = '22222222-2222-4222-8222-222222222222';
const TERM_ID = '33333333-3333-4333-8333-333333333333';

describe('CreateTeacherAssessmentDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(CreateTeacherAssessmentDto, {
      title: 'Quiz 1',
      type: 'quiz',
      class_id: CLASS_ID,
      subject_id: SUBJECT_ID,
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should validate with optional fields', async () => {
    const dto = plainToInstance(CreateTeacherAssessmentDto, {
      title: 'Q1',
      type: 'quiz',
      class_id: CLASS_ID,
      subject_id: SUBJECT_ID,
      max_marks: 100,
      date: '2026-03-31T00:00:00.000Z',
      term_id: TERM_ID,
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('passes with an integer max_marks', async () => {
    const dto = plainToInstance(CreateTeacherAssessmentDto, {
      title: 'Quiz 1',
      type: 'quiz',
      class_id: CLASS_ID,
      subject_id: SUBJECT_ID,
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
      class_id: CLASS_ID,
      subject_id: SUBJECT_ID,
      max_marks: 7.5,
    });
    const errors = await validate(dto);
    const marksError = errors.find((e) => e.property === 'max_marks');
    expect(marksError).toBeDefined();
    expect(marksError?.constraints).toHaveProperty('isInt');
  });

  // R39-02 (sibling sweep): title/type were bare @IsString (no @MaxLength),
  // class_id/subject_id/term_id bare @IsString (not @IsUUID -> P2023 500 on a
  // non-UUID), date bare @IsString (not @IsDateString -> new Date() Invalid
  // Date). title->assessments.name @db.VarChar(255), type @db.VarChar(50).
  async function errorsFor(overrides: Record<string, unknown>, prop: string) {
    const dto = plainToInstance(CreateTeacherAssessmentDto, {
      title: 'Quiz 1',
      type: 'quiz',
      class_id: CLASS_ID,
      subject_id: SUBJECT_ID,
      ...overrides,
    });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === prop);
  }

  it('rejects an over-length title (>200)', async () => {
    expect(
      await errorsFor({ title: 'a'.repeat(201) }, 'title'),
    ).not.toHaveLength(0);
  });

  it('rejects an over-length type (>50)', async () => {
    expect(await errorsFor({ type: 'a'.repeat(51) }, 'type')).not.toHaveLength(
      0,
    );
  });

  it('rejects a non-ISO date', async () => {
    expect(await errorsFor({ date: 'not-a-date' }, 'date')).not.toHaveLength(0);
  });

  it.each([['class_id'], ['subject_id'], ['term_id']])(
    'rejects a non-UUID %s',
    async (prop) => {
      expect(await errorsFor({ [prop]: 'not-a-uuid' }, prop)).not.toHaveLength(
        0,
      );
    },
  );
});
