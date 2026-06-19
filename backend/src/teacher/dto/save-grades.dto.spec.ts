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
});
