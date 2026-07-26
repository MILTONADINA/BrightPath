import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { GradesCreateAssessmentDto } from './create-assessment.dto';

/**
 * R8-31: the grades DTO persisted enum-described status/type as
 * unbounded strings and weight/max_marks/name without bounds, so an out-of-enum
 * status silently broke the publish/verify transitions and report grouping that
 * key on assessments.status. This is the looser sibling of
 * assessments/dto/create-assessment.dto.ts which already uses @IsEnum + bounds.
 */
describe('GradesCreateAssessmentDto validation (R8-31)', () => {
  async function fieldErrors(field: string, value: unknown) {
    const dto = plainToInstance(GradesCreateAssessmentDto, {
      name: 'Mid-Term Exam',
      [field]: value,
    });
    const errors = await validate(dto);
    return errors.some((e) => e.property === field);
  }

  it('accepts a fully valid assessment', async () => {
    const dto = plainToInstance(GradesCreateAssessmentDto, {
      name: 'Mid-Term Exam',
      type: 'exam',
      status: 'draft',
      weight: 30,
      max_marks: 100,
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  describe('type (@IsIn enum)', () => {
    for (const t of ['cat', 'exam', 'quiz', 'assignment', 'project']) {
      it(`accepts the documented type "${t}"`, async () => {
        expect(await fieldErrors('type', t)).toBe(false);
      });
    }

    it('rejects an out-of-enum type', async () => {
      expect(await fieldErrors('type', 'homework')).toBe(true);
    });
  });

  describe('status (@IsIn CREATE_ALLOWED — priv-esc guard)', () => {
    // The create surface may only EXPRESS a non-privileged initial state.
    for (const s of ['draft', 'published']) {
      it(`accepts the creatable status "${s}"`, async () => {
        expect(await fieldErrors('status', s)).toBe(false);
      });
    }

    // Privilege-escalation: verified/released are the role-gated TERMINAL
    // states (HOD/exam-officer chain) and MUST NOT be expressible on create —
    // a plain teacher could otherwise land an assessment directly in the
    // approved state. locked/submitted are likewise non-creatable.
    for (const s of ['verified', 'released', 'locked', 'submitted']) {
      it(`rejects the role-gated/non-creatable status "${s}"`, async () => {
        expect(await fieldErrors('status', s)).toBe(true);
      });
    }

    it('rejects an arbitrary out-of-enum status', async () => {
      expect(await fieldErrors('status', 'archived')).toBe(true);
    });
  });

  describe('weight (0-100)', () => {
    it('rejects a negative weight', async () => {
      expect(await fieldErrors('weight', -1)).toBe(true);
    });

    it('rejects a weight above 100', async () => {
      expect(await fieldErrors('weight', 101)).toBe(true);
    });

    it('accepts a weight of exactly 100', async () => {
      expect(await fieldErrors('weight', 100)).toBe(false);
    });
  });

  describe('max_marks bounds', () => {
    it('rejects max_marks below 1', async () => {
      expect(await fieldErrors('max_marks', 0)).toBe(true);
    });

    it('rejects max_marks above 1000', async () => {
      expect(await fieldErrors('max_marks', 1001)).toBe(true);
    });

    it('accepts a normal max_marks', async () => {
      expect(await fieldErrors('max_marks', 100)).toBe(false);
    });

    // R14-08: `assessments.max_marks` is a Prisma `Int` column and BOTH
    // grade-write DTOs enforce @IsInt() on max_marks. Previously this DTO used
    // @IsNumber, so a fractional max (e.g. 7.5) was accepted at create time —
    // then every grade write 400'd on @IsInt, and on the OFFLINE path that 400
    // became a silent-loss poison op. The assessment DTO must reject fractional
    // max so it agrees with the schema + grade DTOs.
    it('rejects a fractional max_marks (Int column / @IsInt grade write)', async () => {
      expect(await fieldErrors('max_marks', 7.5)).toBe(true);
    });

    it('accepts an integer max_marks at the lower bound', async () => {
      expect(await fieldErrors('max_marks', 1)).toBe(false);
    });

    // `assessments.weight` IS a Decimal(5,2) column, so fractional weight must
    // STILL be accepted — only max_marks tightened to integer.
    it('still accepts a fractional weight (Decimal column)', async () => {
      expect(await fieldErrors('weight', 12.5)).toBe(false);
    });
  });

  describe('name (@MaxLength)', () => {
    it('rejects a name longer than 200 chars', async () => {
      expect(await fieldErrors('name', 'A'.repeat(201))).toBe(true);
    });

    it('accepts a name at the 200-char boundary', async () => {
      expect(await fieldErrors('name', 'A'.repeat(200))).toBe(false);
    });
  });
});
