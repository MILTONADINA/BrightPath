import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { SaveGradesDto } from './save-grades.dto';

describe('SaveGradesDto', () => {
  it('should pass with valid grades', async () => {
    const dto = plainToInstance(SaveGradesDto, {
      grades: [{ student_id: 's1', marks: 85 }],
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  // R4-23: marks must be lower-bounded (no negative marks corrupting GPA).
  it('should reject negative marks (@Min)', async () => {
    const dto = plainToInstance(SaveGradesDto, {
      grades: [{ student_id: 's1', marks: -5 }],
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
      grades: [{ student_id: 's1', marks: 100000 }],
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
      grades: Array.from({ length: 101 }, (_, i) => ({
        student_id: `s${i}`,
        marks: 50,
      })),
    });
    const errors = await validate(dto);
    const gradesErr = errors.find((e) => e.property === 'grades');
    expect(gradesErr?.constraints).toHaveProperty('arrayMaxSize');
  });
});
