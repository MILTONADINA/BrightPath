import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FinanceSummaryQueryDto } from './finance-summary-query.dto';

async function invalidFields(
  input: Record<string, unknown>,
): Promise<string[]> {
  const errors = await validate(plainToInstance(FinanceSummaryQueryDto, input));
  return errors.map(({ property }) => property);
}

describe('FinanceSummaryQueryDto', () => {
  it('accepts a UUID scope and real YYYY-MM-DD calendar days', async () => {
    await expect(
      invalidFields({
        organizationId: '11111111-1111-4111-8111-111111111111',
        startDate: '2026-03-01',
        endDate: '2026-03-31',
      }),
    ).resolves.toEqual([]);
  });

  it.each([
    ['2026-99-99', 'endDate'],
    ['2026-02-31', 'startDate'],
    ['2026-03-01T00:00:00Z', 'startDate'],
  ])('rejects invalid or non-day value %s', async (value, field) => {
    await expect(invalidFields({ [field]: value })).resolves.toContain(field);
  });

  it('rejects a reversed paired range', async () => {
    await expect(
      invalidFields({ startDate: '2026-03-31', endDate: '2026-03-01' }),
    ).resolves.toContain('endDate');
  });
});
