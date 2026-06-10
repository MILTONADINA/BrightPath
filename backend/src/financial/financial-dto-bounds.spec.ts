import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  RecordPaymentDto,
  InitiateMpesaPaymentDto,
} from './financial.controller';

/**
 * Regression guard for audit finding BDB-1 (HIGH): RecordPaymentDto.amount had
 * no bounds, so a NEGATIVE amount produced a `completed` payment row that
 * atomically DECREMENTED invoices.amount_paid — ledger corruption via a single
 * authenticated request. Every money amount must be bounded (0.01 .. 10M),
 * matching the sibling finance module's policy.
 */
describe('financial DTO money bounds (BDB-1/BDB-2)', () => {
  const base = {
    invoice_id: '11111111-2222-4333-8444-555555555555',
    payment_method: 'cash',
  };

  async function errorsFor(amount: unknown) {
    const dto = plainToInstance(RecordPaymentDto, { ...base, amount });
    return validate(dto);
  }

  it('rejects a negative amount', async () => {
    const errors = await errorsFor(-500);
    expect(errors.some((e) => e.property === 'amount')).toBe(true);
  });

  it('rejects a zero amount', async () => {
    const errors = await errorsFor(0);
    expect(errors.some((e) => e.property === 'amount')).toBe(true);
  });

  it('rejects an absurd amount (> 10M cap)', async () => {
    const errors = await errorsFor(10_000_001);
    expect(errors.some((e) => e.property === 'amount')).toBe(true);
  });

  it('accepts a normal amount', async () => {
    const errors = await errorsFor(1500.5);
    expect(errors.filter((e) => e.property === 'amount')).toHaveLength(0);
  });

  it('bounds the M-Pesa initiation amount the same way', async () => {
    const dto = plainToInstance(InitiateMpesaPaymentDto, {
      invoice_id: base.invoice_id,
      phone_number: '+254700000000',
      amount: -100,
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'amount')).toBe(true);
  });
});
