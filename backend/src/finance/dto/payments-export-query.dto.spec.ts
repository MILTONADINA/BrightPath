import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PaymentsExportQueryDto } from './payments-export-query.dto';

describe('PaymentsExportQueryDto', () => {
  it('accepts the bounded cursor contract and calendar-day filters', async () => {
    const errors = await validate(
      plainToInstance(PaymentsExportQueryDto, {
        limit: '100',
        after: 'cursor',
        start_date: '2026-01-01',
        end_date: '2026-12-31',
        status: 'completed,failed',
        method: 'cash',
      }),
    );
    expect(errors).toHaveLength(0);
  });

  it.each(['before', 'page', 'sort'])(
    'rejects unsupported %s mode',
    async (key) => {
      const dto = plainToInstance(PaymentsExportQueryDto, { [key]: 'ignored' });
      const errors = await validate(dto, {
        whitelist: true,
        forbidNonWhitelisted: true,
      });
      expect(errors.some((error) => error.property === key)).toBe(true);
    },
  );

  it('rejects a qualified timestamp instead of silently changing date semantics', async () => {
    const errors = await validate(
      plainToInstance(PaymentsExportQueryDto, {
        start_date: '2026-01-01T00:00:00.000Z',
      }),
    );
    expect(errors.some((error) => error.property === 'start_date')).toBe(true);
  });
});
