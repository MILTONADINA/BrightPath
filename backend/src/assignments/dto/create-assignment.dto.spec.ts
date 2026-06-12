import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateAssignmentDto } from './create-assignment.dto';

/**
 * Regression guard: total_points shipped with a bare `@IsNumber()` and no
 * bounds. It maps to max_score and is used as a percentage divisor downstream,
 * so it must be strictly > 0 and capped (1 .. 1000, max 2 decimal places).
 */
describe('CreateAssignmentDto.total_points bounds', () => {
  async function hasError(value: unknown) {
    const dto = plainToInstance(CreateAssignmentDto, {
      title: 'Essay 1',
      assignment_type: 'homework',
      course_id: 'course-1',
      class_section_id: 'class-1',
      term_id: 'term-1',
      due_date: '2026-03-31',
      total_points: value,
    });
    const errors = await validate(dto);
    return errors.some((e) => e.property === 'total_points');
  }

  it('rejects a zero total_points (divisor must be > 0)', async () => {
    expect(await hasError(0)).toBe(true);
  });

  it('rejects a negative total_points', async () => {
    expect(await hasError(-5)).toBe(true);
  });

  it('rejects a total_points above the 1000 cap', async () => {
    expect(await hasError(1001)).toBe(true);
  });

  it('rejects 3-decimal-place precision', async () => {
    expect(await hasError(100.123)).toBe(true);
  });

  it('accepts a valid total_points', async () => {
    expect(await hasError(100)).toBe(false);
  });
});
