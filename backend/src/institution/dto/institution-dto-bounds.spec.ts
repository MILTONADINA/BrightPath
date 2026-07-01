import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CreateActivityAssessmentDto,
  RecordReadingAssessmentDto,
  CreatePracticalAssessmentDto,
  RecordPracticalScoreDto,
  CreateCareerAssessmentDto,
  RecordMilestoneProgressDto,
  RecordFeedingLogDto,
  RecordNapLogDto,
  UpdateKCPEProgressDto,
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

  // The structured fields (activity_name / engagement_level / skill_demonstrated
  // / observations) must be whitelisted by the DTO — they previously 400'd
  // because they were absent — and engagement_level must be a closed enum.
  describe('CreateActivityAssessmentDto structured fields', () => {
    async function errorsFor(extra: Record<string, unknown>) {
      const dto = plainToInstance(CreateActivityAssessmentDto, {
        student_id: UUID,
        activity_type: 'play',
        ...extra,
      });
      return validate(dto);
    }

    it('accepts the full structured payload', async () => {
      const errors = await errorsFor({
        activity_name: 'Block Tower',
        engagement_level: 'high',
        skill_demonstrated: ['Problem Solving', 'Fine Motor'],
        observations: 'Built a six-block tower unassisted.',
      });
      expect(errors).toHaveLength(0);
    });

    it('rejects an out-of-enum engagement_level', async () => {
      const errors = await errorsFor({ engagement_level: 'super-high' });
      expect(errors.some((e) => e.property === 'engagement_level')).toBe(true);
    });

    it('accepts each valid engagement_level', async () => {
      for (const level of ['high', 'moderate', 'low', 'disengaged']) {
        const errors = await errorsFor({ engagement_level: level });
        expect(errors.some((e) => e.property === 'engagement_level')).toBe(
          false,
        );
      }
    });

    it('rejects a non-string element in skill_demonstrated', async () => {
      const errors = await errorsFor({ skill_demonstrated: ['ok', 42] });
      expect(errors.some((e) => e.property === 'skill_demonstrated')).toBe(
        true,
      );
    });

    it('rejects observations longer than 5000 chars', async () => {
      const errors = await errorsFor({ observations: 'x'.repeat(5001) });
      expect(errors.some((e) => e.property === 'observations')).toBe(true);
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

    for (const field of ['fluency_wpm', 'comprehension_score']) {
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

    // comprehension_score persists to reading_levels.comprehension_score
    // Decimal(5,2) (max 999.99). @Max(1000) let 1000 through and overflowed the
    // column → HTTP 500; the ceiling is now 999.99.
    it('rejects comprehension_score at 1000 (Decimal(5,2) overflow guard)', async () => {
      expect(await hasError('comprehension_score', 1000)).toBe(true);
    });

    it('accepts comprehension_score at the 999.99 boundary', async () => {
      expect(await hasError('comprehension_score', 999.99)).toBe(false);
    });

    it('rejects accuracy_percent above 100', async () => {
      expect(await hasError('accuracy_percent', 101)).toBe(true);
    });

    it('rejects a negative accuracy_percent', async () => {
      expect(await hasError('accuracy_percent', -1)).toBe(true);
    });

    it('accepts a valid accuracy_percent', async () => {
      expect(await hasError('accuracy_percent', 95)).toBe(false);
    });

    it('rejects a reading_level over 100 chars (@MaxLength → VarChar(100))', async () => {
      const dto = plainToInstance(RecordReadingAssessmentDto, {
        student_id: UUID,
        reading_level: 'a'.repeat(101),
      });
      expect(
        (await validate(dto)).some((e) => e.property === 'reading_level'),
      ).toBe(true);
    });

    it('accepts a reading_level at the 100-char boundary', async () => {
      const dto = plainToInstance(RecordReadingAssessmentDto, {
        student_id: UUID,
        reading_level: 'a'.repeat(100),
      });
      expect(
        (await validate(dto)).some((e) => e.property === 'reading_level'),
      ).toBe(false);
    });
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

  // Overflow guard: progress_percentage maps to kcpe_student_progress.score
  // Decimal(5,2) (max 999.99) via primary-progress-map.helper.ts. An unbounded
  // percent (e.g. 100000) overflowed the column → HTTP 500; a negative percent
  // was also accepted. 100 is the correct semantic ceiling for a percentage.
  describe('UpdateKCPEProgressDto.progress_percentage', () => {
    async function hasError(value: unknown) {
      const dto = plainToInstance(UpdateKCPEProgressDto, {
        progress_percentage: value,
      });
      return (await validate(dto)).some(
        (e) => e.property === 'progress_percentage',
      );
    }

    it('rejects a negative percentage', async () => {
      expect(await hasError(-1)).toBe(true);
    });

    it('rejects a percentage above 100 (Decimal(5,2) overflow guard)', async () => {
      expect(await hasError(100000)).toBe(true);
    });

    it('rejects 3-decimal precision', async () => {
      expect(await hasError(50.125)).toBe(true);
    });

    it('accepts a valid percentage', async () => {
      expect(await hasError(87.5)).toBe(false);
    });
  });

  // Dead-UI fix: CareerSessionDialog sends counselor_notes + recommended_careers
  // (a string list). forbidNonWhitelisted previously 400'd them; the DTO now
  // whitelists both. counselor_notes is length-bounded; recommended_careers must
  // be an array of strings.
  describe('CreateCareerAssessmentDto counselor_notes / recommended_careers', () => {
    function build(overrides: Record<string, unknown>) {
      return plainToInstance(CreateCareerAssessmentDto, {
        student_id: UUID,
        assessment_type: 'counselor_session',
        ...overrides,
      });
    }

    async function errorsFor(
      field: string,
      overrides: Record<string, unknown>,
    ) {
      return (await validate(build(overrides))).some(
        (e) => e.property === field,
      );
    }

    it('accepts a counselor_notes string', async () => {
      expect(
        await errorsFor('counselor_notes', { counselor_notes: 'Met student' }),
      ).toBe(false);
    });

    it('rejects counselor_notes over the length cap', async () => {
      expect(
        await errorsFor('counselor_notes', {
          counselor_notes: 'x'.repeat(5001),
        }),
      ).toBe(true);
    });

    it('accepts a recommended_careers string list', async () => {
      expect(
        await errorsFor('recommended_careers', {
          recommended_careers: ['Engineer', 'Doctor'],
        }),
      ).toBe(false);
    });

    it('rejects recommended_careers with a non-string element', async () => {
      expect(
        await errorsFor('recommended_careers', {
          recommended_careers: [1, 2],
        }),
      ).toBe(true);
    });

    it('rejects a non-array recommended_careers', async () => {
      expect(
        await errorsFor('recommended_careers', {
          recommended_careers: 'Engineer',
        }),
      ).toBe(true);
    });

    it('treats both fields as optional', async () => {
      const errors = await validate(build({}));
      expect(
        errors.some(
          (e) =>
            e.property === 'counselor_notes' ||
            e.property === 'recommended_careers',
        ),
      ).toBe(false);
    });
  });

  // child_milestone_progress.status is VarChar(50): the value must be one of the
  // grounded progression statuses, and length-capped to avoid overflow.
  describe('RecordMilestoneProgressDto.status', () => {
    async function statusErrors(value: unknown) {
      const dto = plainToInstance(RecordMilestoneProgressDto, {
        student_id: UUID,
        milestone_id: UUID,
        status: value,
      });
      return (await validate(dto)).some((e) => e.property === 'status');
    }

    for (const ok of [
      'not_started',
      'emerging',
      'developing',
      'in_progress',
      'achieved',
      'exceeded',
    ]) {
      it(`accepts the "${ok}" status`, async () => {
        expect(await statusErrors(ok)).toBe(false);
      });
    }

    it('rejects an unknown status (@IsIn)', async () => {
      expect(await statusErrors('mastered')).toBe(true);
    });

    it('rejects a status over 50 chars (@MaxLength)', async () => {
      expect(await statusErrors('x'.repeat(51))).toBe(true);
    });
  });

  // feeding_logs.meal_type / ate_amount are VarChar(50): cap the DTO fields that
  // persist to them so an oversized value cannot overflow the column.
  describe('RecordFeedingLogDto VarChar(50) bounds', () => {
    function build(overrides: Record<string, unknown>) {
      return plainToInstance(RecordFeedingLogDto, {
        student_id: UUID,
        feeding_time: '2026-06-18T09:00:00.000Z',
        meal_type: 'breakfast',
        log_date: '2026-06-18',
        ...overrides,
      });
    }

    async function errorsFor(
      field: string,
      overrides: Record<string, unknown>,
    ) {
      return (await validate(build(overrides))).some(
        (e) => e.property === field,
      );
    }

    it('accepts a valid meal_type', async () => {
      expect(await errorsFor('meal_type', { meal_type: 'lunch' })).toBe(false);
    });

    it('rejects a meal_type over 50 chars', async () => {
      expect(await errorsFor('meal_type', { meal_type: 'x'.repeat(51) })).toBe(
        true,
      );
    });

    it('accepts a valid amount_eaten', async () => {
      expect(await errorsFor('amount_eaten', { amount_eaten: 'all' })).toBe(
        false,
      );
    });

    it('rejects an amount_eaten over 50 chars', async () => {
      expect(
        await errorsFor('amount_eaten', { amount_eaten: 'x'.repeat(51) }),
      ).toBe(true);
    });
  });

  // nap_logs.quality is VarChar(50): cap the DTO field length.
  describe('RecordNapLogDto.quality VarChar(50) bound', () => {
    async function qualityErrors(value: unknown) {
      const dto = plainToInstance(RecordNapLogDto, {
        student_id: UUID,
        start_time: '2026-06-18T13:00:00.000Z',
        log_date: '2026-06-18',
        quality: value,
      });
      return (await validate(dto)).some((e) => e.property === 'quality');
    }

    it('accepts a valid quality', async () => {
      expect(await qualityErrors('restful')).toBe(false);
    });

    it('rejects a quality over 50 chars', async () => {
      expect(await qualityErrors('x'.repeat(51))).toBe(true);
    });
  });
});
