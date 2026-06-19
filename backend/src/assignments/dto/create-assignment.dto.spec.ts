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
      course_id: '11111111-1111-4111-8111-111111111111',
      class_section_id: '22222222-2222-4222-8222-222222222222',
      term_id: '33333333-3333-4333-8333-333333333333',
      due_date: '2026-03-31T00:00:00.000Z',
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

/**
 * R39-02 regression: title/description/instructions/assignment_type/status
 * shipped with a bare `@IsString()` and no `@MaxLength` (description is a
 * NOT-NULL unbounded TEXT column, instructions an unbounded TEXT) — a TEACHER
 * could POST ~10mb strings (storage-bloat DoS). due_date was `@IsString` (not
 * `@IsDateString`) so a non-ISO value reached a Prisma DateTime? → 500 instead
 * of 400. course_id/class_section_id/subject_id/term_id were bare `@IsString`
 * (not `@IsUUID`) so a non-UUID reached `@db.Uuid` → P2023 500 instead of 400.
 */
describe('CreateAssignmentDto bounds & types (R39-02)', () => {
  const validBase = {
    title: 'Essay 1',
    description: 'Write a 500-word essay.',
    instructions: 'Cite at least three sources.',
    assignment_type: 'homework',
    course_id: '11111111-1111-4111-8111-111111111111',
    class_section_id: '22222222-2222-4222-8222-222222222222',
    subject_id: '44444444-4444-4444-8444-444444444444',
    term_id: '33333333-3333-4333-8333-333333333333',
    due_date: '2026-03-31T00:00:00.000Z',
    total_points: 100,
    status: 'draft',
  };

  async function errorsFor(overrides: Record<string, unknown>, prop: string) {
    const dto = plainToInstance(CreateAssignmentDto, {
      ...validBase,
      ...overrides,
    });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === prop);
  }

  it('accepts a fully valid payload (at-cap values)', async () => {
    const dto = plainToInstance(CreateAssignmentDto, {
      ...validBase,
      title: 'a'.repeat(200),
      description: 'd'.repeat(10000),
      instructions: 'i'.repeat(10000),
      assignment_type: 'h'.repeat(100),
      status: 's'.repeat(50),
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects an over-length title (>200)', async () => {
    expect(
      await errorsFor({ title: 'a'.repeat(201) }, 'title'),
    ).not.toHaveLength(0);
  });

  it('rejects an over-length description (>10000)', async () => {
    expect(
      await errorsFor({ description: 'a'.repeat(10001) }, 'description'),
    ).not.toHaveLength(0);
  });

  it('rejects over-length instructions (>10000)', async () => {
    expect(
      await errorsFor({ instructions: 'a'.repeat(10001) }, 'instructions'),
    ).not.toHaveLength(0);
  });

  it('rejects an over-length assignment_type (>100)', async () => {
    expect(
      await errorsFor({ assignment_type: 'a'.repeat(101) }, 'assignment_type'),
    ).not.toHaveLength(0);
  });

  it('rejects an over-length status (>50)', async () => {
    expect(
      await errorsFor({ status: 'a'.repeat(51) }, 'status'),
    ).not.toHaveLength(0);
  });

  it('rejects a non-ISO due_date', async () => {
    expect(
      await errorsFor({ due_date: 'not-a-date' }, 'due_date'),
    ).not.toHaveLength(0);
  });

  it.each([['course_id'], ['class_section_id'], ['subject_id'], ['term_id']])(
    'rejects a non-UUID %s',
    async (prop) => {
      expect(await errorsFor({ [prop]: 'not-a-uuid' }, prop)).not.toHaveLength(
        0,
      );
    },
  );
});
