import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { InvoicesQueryDto } from './invoices-query.dto';

/**
 * Regression guard: the invoice export dialog appends
 * start_date/end_date/status/term_id. Before this DTO, GET /finance/invoices
 * bound the whole query to PaginationQueryDto and the global forbidNonWhitelisted
 * pipe rejected those keys with 400. InvoicesQueryDto must whitelist them.
 */
describe('InvoicesQueryDto', () => {
  it('accepts the export dialog filter params without error', async () => {
    const dto = plainToInstance(InvoicesQueryDto, {
      start_date: '2026-01-01',
      end_date: '2026-03-31',
      status: 'pending',
      term_id: '11111111-2222-4333-8444-555555555555',
      student_id: '22222222-2222-4222-8222-222222222222',
      limit: '25',
    });

    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('rejects a non-UUID term_id', async () => {
    const dto = plainToInstance(InvoicesQueryDto, { term_id: 'not-a-uuid' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'term_id')).toBe(true);
  });

  it('rejects a non-UUID student_id', async () => {
    const dto = plainToInstance(InvoicesQueryDto, { student_id: 'stu-1' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'student_id')).toBe(true);
  });

  it('rejects a non-ISO start_date', async () => {
    const dto = plainToInstance(InvoicesQueryDto, { start_date: '03/2026' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'start_date')).toBe(true);
  });

  it('rejects timestamp instants for DATE-column filters', async () => {
    const dto = plainToInstance(InvoicesQueryDto, {
      start_date: '2026-03-01T00:00:00.000Z',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'start_date')).toBe(true);
  });
});
