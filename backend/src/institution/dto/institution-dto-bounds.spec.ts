import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CreateActivityAssessmentDto,
  RecordReadingAssessmentDto,
  CreatePracticalAssessmentDto,
  RecordPracticalScoreDto,
} from './institution.dto';

/**
 * Regression guard: the institution assessment DTOs shipped score / max_score
 * fields with bare `@IsNumber()` and no bounds. Scores must be bounded
 * (0 .. 1000) and max_score — used as a percentage divisor (defaults to 100) —
 * must be strictly > 0. Precision is capped at 2 decimal places, mirroring
 * finance/dto/create-payment.dto.ts.
 */
describe('institution assessment DTO score bounds', () => {
  const UUID = '11111111-2222-4333-8444-555555555555';

  describe('CreateActivityAssessmentDto.score', () => {
    async function hasError(value: unknown) {
      const dto = plainToInstance(CreateActivityAssessmentDto, {
        student_id: UUID,
        activity_type: 'painting',
        score: value,
      });
      return (await validate(dto)).some((e) => e.property === 'score');
    }

    it('rejects a negative score', async () => {
      expect(await hasError(-1)).toBe(true);
    });

    it('rejects a score above the cap', async () => {
      expect(await hasError(1001)).toBe(true);
    });

    it('rejects 3-decimal precision', async () => {
      expect(await hasError(50.123)).toBe(true);
    });

    it('accepts a valid score', async () => {
      expect(await hasError(85)).toBe(false);
    });
  });

  describe('RecordReadingAssessmentDto fluency/comprehension scores', () => {
    async function hasError(field: string, value: unknown) {
      const dto = plainToInstance(RecordReadingAssessmentDto, {
        student_id: UUID,
        reading_level: 'fluent',
        [field]: value,
      });
      return (await validate(dto)).some((e) => e.property === field);
    }

    for (const field of ['fluency_score', 'comprehension_score']) {
      it(`rejects a negative ${field}`, async () => {
        expect(await hasError(field, -1)).toBe(true);
      });

      it(`rejects ${field} above the cap`, async () => {
        expect(await hasError(field, 1001)).toBe(true);
      });

      it(`rejects 3-decimal ${field}`, async () => {
        expect(await hasError(field, 1.234)).toBe(true);
      });

      it(`accepts a valid ${field}`, async () => {
        expect(await hasError(field, 80)).toBe(false);
      });
    }
  });

  describe('CreatePracticalAssessmentDto.max_score (divisor)', () => {
    async function hasError(value: unknown) {
      const dto = plainToInstance(CreatePracticalAssessmentDto, {
        name: 'Lab Test',
        subject: 'Chemistry',
        max_score: value,
      });
      return (await validate(dto)).some((e) => e.property === 'max_score');
    }

    it('rejects a zero max_score (divisor must be > 0)', async () => {
      expect(await hasError(0)).toBe(true);
    });

    it('rejects a negative max_score', async () => {
      expect(await hasError(-10)).toBe(true);
    });

    it('rejects a max_score above the cap', async () => {
      expect(await hasError(1001)).toBe(true);
    });

    it('accepts a valid max_score', async () => {
      expect(await hasError(100)).toBe(false);
    });
  });

  describe('RecordPracticalScoreDto.score', () => {
    async function hasError(value: unknown) {
      const dto = plainToInstance(RecordPracticalScoreDto, {
        assessment_id: UUID,
        student_id: UUID,
        score: value,
      });
      return (await validate(dto)).some((e) => e.property === 'score');
    }

    it('rejects a negative score', async () => {
      expect(await hasError(-1)).toBe(true);
    });

    it('rejects a score above the cap', async () => {
      expect(await hasError(1001)).toBe(true);
    });

    it('rejects 3-decimal precision', async () => {
      expect(await hasError(75.125)).toBe(true);
    });

    it('accepts a valid score', async () => {
      expect(await hasError(72.5)).toBe(false);
    });
  });
});
