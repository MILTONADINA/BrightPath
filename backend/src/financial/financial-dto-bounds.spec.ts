import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  RecordPaymentDto,
  InitiateMpesaPaymentDto,
} from './financial.controller';
import {
  CreateInvoiceDto,
  UpdateInvoiceDto,
} from './financial-invoices.controller';
import {
  CreateFeeStructureDto,
  UpdateFeeStructureDto,
} from './financial-fee-structures.controller';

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

  // R122 moved every money field onto @IsExactMoney: money crosses JSON as an
  // exact decimal STRING so a transport parse can never round it through
  // IEEE-754. Both halves of that contract are asserted below — the numeric
  // transport form is rejected outright, AND the 0.01..10M bounds are still
  // enforced on the string form (a bounds check that only ever saw a rejected
  // number would prove nothing about the bounds).
  it.each([
    ['a negative amount', '-500'],
    ['a zero amount', '0'],
    ['an absurd amount (> 10M cap)', '10000001'],
    ['sub-cent precision', '1.005'],
    ['exponent notation', '1.5e3'],
    ['a float transport value (money must cross JSON as a string)', 1500.5],
    ['an integer transport value (money must cross JSON as a string)', 1500],
  ])('rejects %s', async (_name, amount) => {
    const errors = await errorsFor(amount);
    expect(errors.some((e) => e.property === 'amount')).toBe(true);
  });

  it('accepts a normal amount', async () => {
    const errors = await errorsFor('1500.50');
    expect(errors.filter((e) => e.property === 'amount')).toHaveLength(0);
  });

  it('accepts the exact 0.01 and 10M bounds', async () => {
    for (const amount of ['0.01', '10000000']) {
      const errors = await errorsFor(amount);
      expect(errors.filter((e) => e.property === 'amount')).toHaveLength(0);
    }
  });

  it.each([
    ['record payment', RecordPaymentDto, { ...base, amount: '1.005' }],
    [
      'create invoice',
      CreateInvoiceDto,
      {
        student_id: base.invoice_id,
        amount: '1.005',
      },
    ],
    ['update invoice', UpdateInvoiceDto, { amount_paid: '1.005' }],
    [
      'create fee structure',
      CreateFeeStructureDto,
      {
        name: 'Tuition',
        academic_year_id: base.invoice_id,
        category: 'tuition',
        amount: '1.005',
      },
    ],
    ['update fee structure', UpdateFeeStructureDto, { amount: '1.005' }],
  ])('rejects sub-cent precision for %s', async (_name, dtoType, value) => {
    const errors = await validate(plainToInstance(dtoType, value));
    expect(
      errors.some(
        (e) => e.property === 'amount' || e.property === 'amount_paid',
      ),
    ).toBe(true);
  });

  it.each([['-100'], ['0'], ['10000001'], [1000]])(
    'rejects invalid M-Pesa initiation amount %p',
    async (amount) => {
      const dto = plainToInstance(InitiateMpesaPaymentDto, {
        invoice_id: base.invoice_id,
        phone_number: '+254700000000',
        amount,
      });
      const errors = await validate(dto);
      expect(errors.some((e) => e.property === 'amount')).toBe(true);
    },
  );

  it('accepts an exact M-Pesa decimal string at the transport boundary', async () => {
    const dto = plainToInstance(InitiateMpesaPaymentDto, {
      invoice_id: base.invoice_id,
      phone_number: '+254700000000',
      amount: '1000.00',
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'amount')).toHaveLength(0);
  });

  // String-length bounds: payment_method maps to payments.payment_method
  // VarChar(50) and transaction_reference maps to payment_reference VarChar(255).
  // Without @MaxLength an overlong value passes the whitelist pipe and reaches
  // Prisma, where Postgres raises "value too long" -> unhandled 500 instead of
  // a clean 400.
  it('rejects payment_method longer than 50 chars (VarChar(50))', async () => {
    const dto = plainToInstance(RecordPaymentDto, {
      ...base,
      amount: '100.00',
      payment_method: 'x'.repeat(51),
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'payment_method')).toBe(true);
  });

  it('accepts payment_method at the 50-char boundary', async () => {
    const dto = plainToInstance(RecordPaymentDto, {
      ...base,
      amount: '100.00',
      payment_method: 'x'.repeat(50),
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'payment_method')).toHaveLength(
      0,
    );
  });

  it('rejects transaction_reference longer than 255 chars (VarChar(255))', async () => {
    const dto = plainToInstance(RecordPaymentDto, {
      ...base,
      amount: '100.00',
      transaction_reference: 'x'.repeat(256),
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'transaction_reference')).toBe(
      true,
    );
  });

  it('accepts transaction_reference at the 255-char boundary', async () => {
    const dto = plainToInstance(RecordPaymentDto, {
      ...base,
      amount: '100.00',
      transaction_reference: 'x'.repeat(255),
    });
    const errors = await validate(dto);
    expect(
      errors.filter((e) => e.property === 'transaction_reference'),
    ).toHaveLength(0);
  });
});
