import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateHomeworkDto } from './create-homework.dto';

const CLASS_ID = '11111111-1111-4111-8111-111111111111';
const SUBJECT_ID = '22222222-2222-4222-8222-222222222222';

/**
 * R39-02 (sibling sweep): CreateHomeworkDto shipped title/description with a
 * bare @IsString (no @MaxLength) while title maps to lms_assignments.title and
 * description to a TEXT column (defaulted to ''); class_id/subject_id were bare
 * @IsString (not @IsUUID -> P2023 500 on a non-UUID @db.Uuid FK); due_date was
 * bare @IsString (not @IsDateString -> new Date() Invalid Date into DateTime?).
 */
describe('CreateHomeworkDto bounds & types (R39-02 sibling)', () => {
  const validBase = {
    title: 'Read chapter 3',
    description: 'Answer the review questions.',
    class_id: CLASS_ID,
    subject_id: SUBJECT_ID,
    due_date: '2026-03-31T00:00:00.000Z',
  };

  async function errorsFor(overrides: Record<string, unknown>, prop: string) {
    const dto = plainToInstance(CreateHomeworkDto, {
      ...validBase,
      ...overrides,
    });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === prop);
  }

  it('accepts a fully valid payload (at-cap values)', async () => {
    const dto = plainToInstance(CreateHomeworkDto, {
      ...validBase,
      title: 'a'.repeat(200),
      description: 'd'.repeat(10000),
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

  it('rejects a non-ISO due_date', async () => {
    expect(
      await errorsFor({ due_date: 'not-a-date' }, 'due_date'),
    ).not.toHaveLength(0);
  });

  it.each([['class_id'], ['subject_id']])(
    'rejects a non-UUID %s',
    async (prop) => {
      expect(await errorsFor({ [prop]: 'not-a-uuid' }, prop)).not.toHaveLength(
        0,
      );
    },
  );
});
