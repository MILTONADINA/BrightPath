import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FinanceReportExportQueryDto } from './finance-report-export-query.dto';

describe('FinanceReportExportQueryDto', () => {
  it('accepts optional date-only report bounds', async () => {
    const dto = plainToInstance(FinanceReportExportQueryDto, {
      start_date: '2026-01-01',
      end_date: '2026-12-31',
    });
    await expect(validate(dto)).resolves.toHaveLength(0);
    await expect(
      validate(new FinanceReportExportQueryDto()),
    ).resolves.toHaveLength(0);
  });

  it.each([
    ['start_date', '2026-01-01T00:00:00.000Z'],
    ['end_date', '2026-02-30'],
    ['start_date', '01/02/2026'],
  ])('rejects non-calendar-day %s=%s', async (field, value) => {
    const errors = await validate(
      plainToInstance(FinanceReportExportQueryDto, { [field]: value }),
    );
    expect(errors.some((error) => error.property === field)).toBe(true);
  });
});
