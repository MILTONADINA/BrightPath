import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { InvoiceExportQueryDto } from './invoice-export-query.dto';

/**
 * Regression guard: GET /finance/invoices/export used to bind fromDate/toDate as
 * raw @Query strings. A malformed date became `new Date('garbage')` (Invalid
 * Date) fed into the Prisma issue_date filter → 500. Routing through this DTO
 * makes the global ValidationPipe reject a bad date with a clean 400.
 */
describe('InvoiceExportQueryDto', () => {
  it('accepts valid ISO dates', async () => {
    const dto = plainToInstance(InvoiceExportQueryDto, {
      fromDate: '2026-01-01',
      toDate: '2026-12-31',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('accepts an empty query (both dates optional)', async () => {
    const errors = await validate(plainToInstance(InvoiceExportQueryDto, {}));
    expect(errors).toHaveLength(0);
  });

  it('rejects a malformed fromDate (400 instead of a 500)', async () => {
    const dto = plainToInstance(InvoiceExportQueryDto, {
      fromDate: 'notadate',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'fromDate')).toBe(true);
  });

  it('rejects a malformed toDate', async () => {
    const dto = plainToInstance(InvoiceExportQueryDto, {
      toDate: '31/12/2026',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'toDate')).toBe(true);
  });

  it('rejects timestamps because issue_date is a calendar day', async () => {
    const dto = plainToInstance(InvoiceExportQueryDto, {
      fromDate: '2026-01-01T23:30:00-05:00',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'fromDate')).toBe(true);
  });
});
