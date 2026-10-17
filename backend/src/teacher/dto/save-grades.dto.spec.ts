import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { SaveGradesDto } from './save-grades.dto';

const UUID = '11111111-2222-4333-8444-555555555555';

describe('SaveGradesDto', () => {
  it('should pass with valid grades', async () => {
    const dto = plainToInstance(SaveGradesDto, {
      grades: [{ student_id: UUID, marks: 85 }],
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  // student_id must be a UUID (a non-UUID would target no real student row).
  it('should reject a non-UUID student_id (@IsUUID)', async () => {
    const dto = plainToInstance(SaveGradesDto, {
      grades: [{ student_id: 'not-a-uuid', marks: 85 }],
    });
    const errors = await validate(dto);
    const gradesErr = errors.find((e) => e.property === 'grades');
    const childErr = gradesErr?.children?.[0]?.children?.find(
      (c) => c.property === 'student_id',
    );
    expect(childErr?.constraints).toHaveProperty('isUuid');
  });

  // R4-23: marks must be lower-bounded (no negative marks corrupting GPA).
  it('should reject negative marks (@Min)', async () => {
    const dto = plainToInstance(SaveGradesDto, {
      grades: [{ student_id: UUID, marks: -5 }],
    });
    const errors = await validate(dto);
    const gradesErr = errors.find((e) => e.property === 'grades');
    const childErr = gradesErr?.children?.[0]?.children?.find(
      (c) => c.property === 'marks',
    );
    expect(childErr?.constraints).toHaveProperty('min');
  });

  // R4-23: absolute ceiling on marks (per-assessment cap is in the service).
  it('should reject absurdly large marks (@Max)', async () => {
    const dto = plainToInstance(SaveGradesDto, {
      grades: [{ student_id: UUID, marks: 100000 }],
    });
    const errors = await validate(dto);
    const gradesErr = errors.find((e) => e.property === 'grades');
    const childErr = gradesErr?.children?.[0]?.children?.find(
      (c) => c.property === 'marks',
    );
    expect(childErr?.constraints).toHaveProperty('max');
  });

  // R4-23: a single $transaction of N upserts must be bounded.
  it('should reject more than 100 grade entries (@ArrayMaxSize)', async () => {
    const dto = plainToInstance(SaveGradesDto, {
      grades: Array.from({ length: 101 }, () => ({
        student_id: UUID,
        marks: 50,
      })),
    });
    const errors = await validate(dto);
    const gradesErr = errors.find((e) => e.property === 'grades');
    expect(gradesErr?.constraints).toHaveProperty('arrayMaxSize');
  });

  /**
   * `grades.letter_grade` is `@db.VarChar(5)` (model grades; baseline DDL
   * "letter_grade" VARCHAR(5), never widened). This cap was 8, so a 6-8
   * character grade passed validation and then hit P2000 INSIDE the
   * SERIALIZABLE upsert transaction — aborting every grade in the chunk, not
   * just the offending one, and surfacing as a bare "value is too long" 400.
   * The portal's own input allowed 8 characters, so teachers were invited to
   * type exactly the values that would fail.
   */
  it('REGRESSION: rejects a letter grade longer than the VarChar(5) column', async () => {
    const dto = plainToInstance(SaveGradesDto, {
      grades: [{ student_id: UUID, marks: 85, grade: 'A+++++' }],
    });
    const errors = await validate(dto);
    const gradesErr = errors.find((e) => e.property === 'grades');
    const childErr = gradesErr?.children?.[0]?.children?.find(
      (e) => e.property === 'grade',
    );
    expect(childErr?.constraints).toHaveProperty('maxLength');
  });

  it('still accepts every grade the column can hold', async () => {
    for (const grade of ['A', 'B+', 'C-', 'A++', 'PASS']) {
      const dto = plainToInstance(SaveGradesDto, {
        grades: [{ student_id: UUID, marks: 85, grade }],
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    }
    // Exactly at the column width.
    const atLimit = plainToInstance(SaveGradesDto, {
      grades: [{ student_id: UUID, marks: 85, grade: 'ABCDE' }],
    });
    expect(await validate(atLimit)).toHaveLength(0);
  });
});
