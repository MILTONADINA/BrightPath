import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { UpdateInvoiceDto } from './update-invoice.dto';

describe('UpdateInvoiceDto', () => {
  it('accepts a canonical status', async () => {
    const dto = plainToInstance(UpdateInvoiceDto, { status: 'paid' });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.status).toBe('paid');
  });

  // Regression: the portal cancelInvoice() sends the American 'canceled'
  // (single-l). The @Transform must coerce it to the British canonical
  // 'cancelled' BEFORE @IsIn validates, otherwise the PATCH 400s.
  it("coerces the portal's 'canceled' to 'cancelled' and validates", async () => {
    const dto = plainToInstance(UpdateInvoiceDto, { status: 'canceled' });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
    expect(dto.status).toBe('cancelled');
  });

  it('coerces other legacy synonyms before validation', async () => {
    const dto = plainToInstance(UpdateInvoiceDto, { status: 'VOID' });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.status).toBe('cancelled');
  });

  it('still rejects a genuinely unknown status', async () => {
    const dto = plainToInstance(UpdateInvoiceDto, { status: 'banana' });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'status')).toBeDefined();
  });

  it('leaves a non-string status untouched (no coercion crash)', async () => {
    const dto = plainToInstance(UpdateInvoiceDto, { status: 123 as never });
    const errors = await validate(dto);
    // 123 is not in the @IsIn set → rejected, but the transform must not throw.
    expect(errors.find((e) => e.property === 'status')).toBeDefined();
  });

  it('allows status to be omitted (optional)', async () => {
    const dto = plainToInstance(UpdateInvoiceDto, { notes: 'hi' });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('plain instantiation does not throw', () => {
    expect(() => new UpdateInvoiceDto()).not.toThrow();
  });
});
