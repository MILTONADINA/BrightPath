import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  CreateInvoiceWithItemsDto,
  InvoiceItemDto,
} from './create-invoice.dto';
import { CreateFeeStructureDto } from './create-fee-structure.dto';
import {
  CreateFeeProfileDto,
  CreateTenantInvoiceDto,
} from './finance-writes.dto';

/**
 * Regression guard for audit finding F-018 (MEDIUM): the finance invoice and
 * fee-structure money DTOs shipped with bare `@IsNumber()` and no bounds, so a
 * negative / >10M / sub-cent amount flowed straight into invoices.service.ts and
 * corrupted the ledger. Every monetary field must now be bounded
 * (0.01/0 .. 10,000,000, max 2 decimal places), mirroring create-payment.dto.ts.
 */
describe('finance DTO money bounds (F-018)', () => {
  const UUID = '11111111-2222-4333-8444-555555555555';

  async function itemErrors(field: string, value: unknown) {
    const dto = plainToInstance(InvoiceItemDto, {
      description: 'Tuition',
      [field]: value,
    });
    const errors = await validate(dto);
    return errors.some((e) => e.property === field);
  }

  describe('InvoiceItemDto.amount', () => {
    it('rejects a negative amount', async () => {
      expect(await itemErrors('amount', -500)).toBe(true);
    });

    it('rejects a zero amount (must be at least 0.01)', async () => {
      expect(await itemErrors('amount', 0)).toBe(true);
    });

    it('rejects an amount above the 10M cap', async () => {
      expect(await itemErrors('amount', 10_000_001)).toBe(true);
    });

    it('rejects 3-decimal-place precision', async () => {
      expect(await itemErrors('amount', 100.123)).toBe(true);
    });

    it('accepts a normal 2dp amount', async () => {
      expect(await itemErrors('amount', 15000.5)).toBe(false);
    });
  });

  describe('InvoiceItemDto.unit_price', () => {
    it('rejects a negative unit_price', async () => {
      expect(await itemErrors('unit_price', -1)).toBe(true);
    });

    it('rejects a unit_price above the cap', async () => {
      expect(await itemErrors('unit_price', 10_000_001)).toBe(true);
    });

    it('rejects 3-decimal unit_price', async () => {
      expect(await itemErrors('unit_price', 1.005)).toBe(true);
    });

    it('accepts a valid unit_price', async () => {
      expect(await itemErrors('unit_price', 450)).toBe(false);
    });
  });

  describe('CreateInvoiceWithItemsDto money fields', () => {
    async function invoiceErrors(field: string, value: unknown) {
      const dto = plainToInstance(CreateInvoiceWithItemsDto, {
        invoice_number: 'INV-1',
        student_id: UUID,
        academic_year_id: UUID,
        issue_date: '2026-03-01',
        due_date: '2026-03-31',
        [field]: value,
      });
      const errors = await validate(dto);
      return errors.some((e) => e.property === field);
    }

    for (const field of ['subtotal', 'discount_amount', 'total_amount']) {
      it(`rejects a negative ${field}`, async () => {
        expect(await invoiceErrors(field, -1)).toBe(true);
      });

      it(`rejects ${field} above the 10M cap`, async () => {
        expect(await invoiceErrors(field, 10_000_001)).toBe(true);
      });

      it(`rejects 3-decimal ${field}`, async () => {
        expect(await invoiceErrors(field, 1.234)).toBe(true);
      });

      it(`accepts a valid ${field}`, async () => {
        expect(await invoiceErrors(field, 28000)).toBe(false);
      });
    }
  });

  describe('CreateFeeStructureDto.amount', () => {
    async function feeErrors(value: unknown) {
      const dto = plainToInstance(CreateFeeStructureDto, {
        name: 'Tuition Fee - Term 1',
        category: 'tuition',
        academic_year_id: UUID,
        amount: value,
      });
      const errors = await validate(dto);
      return errors.some((e) => e.property === 'amount');
    }

    it('rejects a negative amount', async () => {
      expect(await feeErrors(-500)).toBe(true);
    });

    it('rejects a zero amount (must be at least 0.01)', async () => {
      expect(await feeErrors(0)).toBe(true);
    });

    it('rejects an amount above the 10M cap', async () => {
      expect(await feeErrors(10_000_001)).toBe(true);
    });

    it('rejects 3-decimal-place precision', async () => {
      expect(await feeErrors(100.123)).toBe(true);
    });

    it('accepts a normal amount', async () => {
      expect(await feeErrors(25000)).toBe(false);
    });
  });

  // R8-30: fee-profile and tenant-invoice amounts feed ledger rows but shipped
  // with @Min(0) and no @Max / decimal cap — the sibling MONEY_MAX pattern
  // (10,000,000, 2 dp) must apply here too.
  describe('CreateFeeProfileDto.amount (R8-30)', () => {
    async function profileErrors(value: unknown) {
      const dto = plainToInstance(CreateFeeProfileDto, {
        name: 'Tuition',
        amount: value,
      });
      const errors = await validate(dto);
      return errors.some((e) => e.property === 'amount');
    }

    it('rejects a negative amount', async () => {
      expect(await profileErrors(-1)).toBe(true);
    });

    it('rejects an amount above the 10M cap', async () => {
      expect(await profileErrors(10_000_001)).toBe(true);
    });

    it('rejects 3-decimal-place precision', async () => {
      expect(await profileErrors(100.123)).toBe(true);
    });

    it('accepts a normal 2dp amount', async () => {
      expect(await profileErrors(15000.5)).toBe(false);
    });
  });

  describe('CreateTenantInvoiceDto.amount (R8-30)', () => {
    async function invoiceErrors(value: unknown) {
      const dto = plainToInstance(CreateTenantInvoiceDto, {
        amount: value,
        description: 'Subscription',
        due_date: '2026-07-15',
      });
      const errors = await validate(dto);
      return errors.some((e) => e.property === 'amount');
    }

    it('rejects a negative amount', async () => {
      expect(await invoiceErrors(-1)).toBe(true);
    });

    it('rejects an amount above the 10M cap', async () => {
      expect(await invoiceErrors(10_000_001)).toBe(true);
    });

    it('rejects 3-decimal-place precision', async () => {
      expect(await invoiceErrors(99.999)).toBe(true);
    });

    it('accepts a normal amount', async () => {
      expect(await invoiceErrors(100)).toBe(false);
    });
  });
});
