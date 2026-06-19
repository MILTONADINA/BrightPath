import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateLogbookEntriesDto } from './tvet.dto';

/**
 * Input-validation gap: CreateLogbookEntriesDto.week_number used a bare @IsInt()
 * with no @Min/@Max, admitting negative or 2^31-scale values. Mirror the sibling
 * UpdateLogbookEntryDto bound (week_number 0..104).
 */
describe('tvet logbook DTO week_number bounds', () => {
  const base = {
    attachment_id: '11111111-2222-4333-8444-555555555555',
    entry_date: '2026-01-15',
    activities_description: 'Serviced engines',
  };

  async function errorsFor(value: unknown) {
    const dto = plainToInstance(CreateLogbookEntriesDto, {
      ...base,
      week_number: value,
    });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === 'week_number');
  }

  it('rejects a negative value', async () => {
    expect(await errorsFor(-1)).not.toHaveLength(0);
  });

  it('rejects a value over the 104 cap', async () => {
    expect(await errorsFor(105)).not.toHaveLength(0);
  });

  it('accepts a normal in-bounds value', async () => {
    expect(await errorsFor(12)).toHaveLength(0);
  });

  it('accepts an omitted value (optional)', async () => {
    expect(await errorsFor(undefined)).toHaveLength(0);
  });
});
