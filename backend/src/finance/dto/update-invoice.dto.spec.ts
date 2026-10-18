import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { FinanceUpdateInvoiceDto } from './update-invoice.dto';

describe('FinanceUpdateInvoiceDto', () => {
  it('accepts a canonical operator-managed status', async () => {
    const dto = plainToInstance(FinanceUpdateInvoiceDto, {
      status: 'overdue',
    });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.status).toBe('overdue');
  });

  // Regression: the portal cancelInvoice() sends the American 'canceled'
  // (single-l). The @Transform must coerce it to the British canonical
  // 'cancelled' BEFORE @IsIn validates, otherwise the PATCH 400s.
  // Terminal states (cancelled/refunded) are NOT PATCHable via the generic
  // update — they must go through the fail-closed cancel/void endpoints. The
  // @Transform still coerces the synonym, but @IsIn(PATCHABLE) then rejects it.
  it("coerces 'canceled'→'cancelled' but REJECTS it as non-PATCHable", async () => {
    const dto = plainToInstance(FinanceUpdateInvoiceDto, {
      status: 'canceled',
    });
    const errors = await validate(dto);
    expect(dto.status).toBe('cancelled');
    expect(errors.find((e) => e.property === 'status')).toBeDefined();
  });

  it('rejects the VOID→cancelled terminal transition on the generic PATCH', async () => {
    const dto = plainToInstance(FinanceUpdateInvoiceDto, { status: 'VOID' });
    expect(dto.status).toBe('cancelled');
    expect(
      (await validate(dto)).find((e) => e.property === 'status'),
    ).toBeDefined();
  });

  it('normalizes completed to paid but rejects the payment-derived status', async () => {
    const dto = plainToInstance(FinanceUpdateInvoiceDto, {
      status: 'completed',
    });
    expect(dto.status).toBe('paid');
    expect(
      (await validate(dto)).find((error) => error.property === 'status'),
    ).toBeDefined();
  });

  it('still rejects a genuinely unknown status', async () => {
    const dto = plainToInstance(FinanceUpdateInvoiceDto, {
      status: 'banana',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'status')).toBeDefined();
  });

  it('leaves a non-string status untouched (no coercion crash)', async () => {
    const dto = plainToInstance(FinanceUpdateInvoiceDto, {
      status: 123 as never,
    });
    const errors = await validate(dto);
    // 123 is not in the @IsIn set → rejected, but the transform must not throw.
    expect(errors.find((e) => e.property === 'status')).toBeDefined();
  });

  it('allows status to be omitted (optional)', async () => {
    const dto = plainToInstance(FinanceUpdateInvoiceDto, { notes: 'hi' });
    expect(await validate(dto)).toHaveLength(0);
  });

  it.each([
    '2026-08-23T00:00:00+03:00',
    '2026-08-23T00:00:00.000Z',
    '2026-02-30',
  ])('rejects non-calendar or impossible due day %s', async (due_date) => {
    const dto = plainToInstance(FinanceUpdateInvoiceDto, { due_date });
    expect(
      (await validate(dto)).find((error) => error.property === 'due_date'),
    ).toBeDefined();
  });

  it('accepts a bare Gregorian due day', async () => {
    const dto = plainToInstance(FinanceUpdateInvoiceDto, {
      due_date: '2026-08-23',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('plain instantiation does not throw', () => {
    expect(() => new FinanceUpdateInvoiceDto()).not.toThrow();
  });
});
