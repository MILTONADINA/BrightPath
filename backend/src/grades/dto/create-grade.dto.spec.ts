import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { DECORATORS } from '@nestjs/swagger';
import { CreateGradeDto } from './create-grade.dto';

/**
 * Numeric bounds guard for CreateGradeDto. marks_obtained is Decimal(6,2) and
 * max_marks is an Int divisor for the generated percentage column
 * (`marks_obtained / max_marks * 100`, itself Decimal(5,2)). Without bounds an
 * oversized value overflows the column and a zero max_marks divides by zero —
 * both surfacing as a 500 inside the write transaction instead of a 400.
 */
describe('CreateGradeDto numeric bounds', () => {
  const UUID = '11111111-2222-4333-8444-555555555555';

  function build(overrides: Record<string, unknown>) {
    return plainToInstance(CreateGradeDto, {
      tenant_id: UUID,
      student_id: UUID,
      subject_id: UUID,
      assessment_id: UUID,
      class_id: UUID,
      term_id: UUID,
      marks_obtained: 85,
      max_marks: 100,
      ...overrides,
    });
  }

  async function errorsFor(field: string, overrides: Record<string, unknown>) {
    return (await validate(build(overrides))).some((e) => e.property === field);
  }

  it('accepts a valid grade row', async () => {
    expect(await validate(build({}))).toHaveLength(0);
  });

  it('rejects a negative marks_obtained', async () => {
    expect(await errorsFor('marks_obtained', { marks_obtained: -1 })).toBe(
      true,
    );
  });

  it('rejects marks_obtained above the Decimal(6,2) cap', async () => {
    expect(await errorsFor('marks_obtained', { marks_obtained: 10000 })).toBe(
      true,
    );
  });

  it('accepts marks_obtained at the cap (9999.99)', async () => {
    expect(await errorsFor('marks_obtained', { marks_obtained: 9999.99 })).toBe(
      false,
    );
  });

  it('rejects a zero max_marks (divide-by-zero divisor)', async () => {
    expect(await errorsFor('max_marks', { max_marks: 0 })).toBe(true);
  });

  it('rejects a max_marks above the cap', async () => {
    expect(await errorsFor('max_marks', { max_marks: 10000 })).toBe(true);
  });

  it('rejects a non-integer max_marks', async () => {
    expect(await errorsFor('max_marks', { max_marks: 50.5 })).toBe(true);
  });

  it('accepts max_marks at the bounds (1 and 9999)', async () => {
    expect(await errorsFor('max_marks', { max_marks: 1 })).toBe(false);
    expect(await errorsFor('max_marks', { max_marks: 9999 })).toBe(false);
  });

  it('publishes integer OpenAPI schemas for integer-validated fields', () => {
    for (const field of ['max_marks', 'points']) {
      expect(
        Reflect.getMetadata(
          DECORATORS.API_MODEL_PROPERTIES,
          CreateGradeDto.prototype,
          field,
        ),
      ).toEqual(expect.objectContaining({ type: 'integer', format: 'int32' }));
    }
  });

  // letter_grade is @db.VarChar(5) (model grades) — the DTO must cap at 5 so an
  // over-long value is rejected as 400 instead of overflowing the column (500).
  // Mirrors SyncPushGradeDto's @MaxLength(5).
  it('rejects a 6-char letter_grade (exceeds VarChar(5))', async () => {
    expect(await errorsFor('letter_grade', { letter_grade: 'ABCDEF' })).toBe(
      true,
    );
  });

  it('accepts a 5-char letter_grade (at the VarChar(5) cap)', async () => {
    expect(await errorsFor('letter_grade', { letter_grade: 'ABCDE' })).toBe(
      false,
    );
  });

  it('accepts a typical short letter_grade', async () => {
    expect(await errorsFor('letter_grade', { letter_grade: 'B+' })).toBe(false);
  });
});
