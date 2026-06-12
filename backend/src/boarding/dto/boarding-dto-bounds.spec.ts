import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateMessBillDto, UpdateMessBillDto } from './boarding.dto';

/**
 * Regression guard for the "Unbounded money DTOs" audit finding (MED): the mess
 * bill money fields used a bare @IsNumber() while persisting to Decimal columns
 * (mess_bills.total_amount / .amount_paid — db.Decimal(10,2)). Without bounds a
 * caller could submit a negative, absurdly large, or >2-decimal value. Every
 * money amount must be bounded (0 .. 10M, max 2 decimals), matching the finance
 * module's policy.
 */
describe('boarding mess-bill DTO money bounds', () => {
  const createBase = {
    hostel_allocation_id: '11111111-2222-4333-8444-555555555555',
    billing_period_start: '2026-01-01',
    billing_period_end: '2026-03-31',
  };

  async function createErrorsFor(field: 'total_amount' | 'amount_paid', value: unknown) {
    const dto = plainToInstance(CreateMessBillDto, {
      ...createBase,
      total_amount: 15000,
      [field]: value,
    });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === field);
  }

  async function updateErrorsFor(field: 'total_amount' | 'amount_paid', value: unknown) {
    const dto = plainToInstance(UpdateMessBillDto, { [field]: value });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === field);
  }

  describe.each<'total_amount' | 'amount_paid'>(['total_amount', 'amount_paid'])(
    'CreateMessBillDto.%s',
    (field) => {
      it('rejects a negative value', async () => {
        expect(await createErrorsFor(field, -1)).not.toHaveLength(0);
      });

      it('rejects a value over the 10M cap', async () => {
        expect(await createErrorsFor(field, 10_000_001)).not.toHaveLength(0);
      });

      it('rejects a value with more than 2 decimal places', async () => {
        expect(await createErrorsFor(field, 100.123)).not.toHaveLength(0);
      });

      it('accepts a normal in-bounds value', async () => {
        expect(await createErrorsFor(field, 15000.5)).toHaveLength(0);
      });

      it('accepts zero', async () => {
        expect(await createErrorsFor(field, 0)).toHaveLength(0);
      });
    },
  );

  describe.each<'total_amount' | 'amount_paid'>(['total_amount', 'amount_paid'])(
    'UpdateMessBillDto.%s',
    (field) => {
      it('rejects a negative value', async () => {
        expect(await updateErrorsFor(field, -1)).not.toHaveLength(0);
      });

      it('rejects a value over the 10M cap', async () => {
        expect(await updateErrorsFor(field, 10_000_001)).not.toHaveLength(0);
      });

      it('rejects a value with more than 2 decimal places', async () => {
        expect(await updateErrorsFor(field, 100.123)).not.toHaveLength(0);
      });

      it('accepts a normal in-bounds value', async () => {
        expect(await updateErrorsFor(field, 15000.5)).toHaveLength(0);
      });
    },
  );
});
