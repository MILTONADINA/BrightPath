import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  CreateInvoiceWithItemsDto,
  InvoiceItemDto,
} from './create-invoice.dto';
import { FinanceCreateFeeStructureDto } from './create-fee-structure.dto';
import {
  CreateFeeProfileDto,
  CreateTenantInvoiceDto,
  RecordSubscriptionPaymentDto,
} from './finance-writes.dto';
import { CreatePaymentPlanDto } from './create-payment-plan.dto';
import { FinanceUpdateFeeStructureDto } from './update-fee-structure.dto';
import { UpdatePaymentDto } from './update-payment.dto';
import { CreatePaymentDto } from './create-payment.dto';
import { CreateRefundDto } from './create-refund.dto';
import { SendInvoiceReminderDto } from './send-invoice-reminder.dto';
import {
  CreateFeeReminderRuleDto,
  UpdateFeeReminderRuleDto,
} from './fee-reminder-rule.dto';

/**
 * Regression guard for audit finding F-018 (MEDIUM): the finance invoice and
 * fee-structure money DTOs shipped with bare `@IsNumber()` and no bounds, so a
 * negative / >10M / sub-cent amount flowed straight into invoices.service.ts and
 * corrupted the ledger. Every monetary field must now be bounded
 * (0.01/0 .. 10,000,000, max 2 decimal places), mirroring create-payment.dto.ts.
 *
 * R122: those bounds are now enforced by `@IsExactMoney` (common/exact-money
 * .decorator.ts), which additionally requires money to arrive as an EXACT
 * DECIMAL STRING. A JSON number has already been through IEEE-754 by the time
 * class-validator sees it, so the fixtures below are decimal strings — passing
 * a bare number here would assert the pre-R122 contract and would also make
 * every `rejects …` case pass for the wrong reason (rejected as a non-string
 * rather than as out-of-bounds).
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
      expect(await itemErrors('amount', '-500')).toBe(true);
    });

    it('rejects a zero amount (must be at least 0.01)', async () => {
      expect(await itemErrors('amount', '0')).toBe(true);
    });

    it('rejects an amount above the 10M cap', async () => {
      expect(await itemErrors('amount', '10000001')).toBe(true);
    });

    it('rejects 3-decimal-place precision', async () => {
      expect(await itemErrors('amount', '100.123')).toBe(true);
    });

    it('accepts a normal 2dp amount', async () => {
      expect(await itemErrors('amount', '15000.50')).toBe(false);
    });
  });

  describe('InvoiceItemDto.unit_price', () => {
    it('rejects a negative unit_price', async () => {
      expect(await itemErrors('unit_price', '-1')).toBe(true);
    });

    it('rejects a unit_price above the cap', async () => {
      expect(await itemErrors('unit_price', '10000001')).toBe(true);
    });

    it('rejects 3-decimal unit_price', async () => {
      expect(await itemErrors('unit_price', '1.005')).toBe(true);
    });

    it('accepts a valid unit_price', async () => {
      expect(await itemErrors('unit_price', '450.00')).toBe(false);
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
        expect(await invoiceErrors(field, '-1')).toBe(true);
      });

      it(`rejects ${field} above the 10M cap`, async () => {
        expect(await invoiceErrors(field, '10000001')).toBe(true);
      });

      it(`rejects 3-decimal ${field}`, async () => {
        expect(await invoiceErrors(field, '1.234')).toBe(true);
      });

      it(`accepts a valid ${field}`, async () => {
        expect(await invoiceErrors(field, '28000.00')).toBe(false);
      });
    }
  });

  describe('FinanceCreateFeeStructureDto.amount', () => {
    async function feeErrors(value: unknown) {
      const dto = plainToInstance(FinanceCreateFeeStructureDto, {
        name: 'Tuition Fee - Term 1',
        category: 'tuition',
        academic_year_id: UUID,
        amount: value,
      });
      const errors = await validate(dto);
      return errors.some((e) => e.property === 'amount');
    }

    it('rejects a negative amount', async () => {
      expect(await feeErrors('-500')).toBe(true);
    });

    it('rejects a zero amount (must be at least 0.01)', async () => {
      expect(await feeErrors('0')).toBe(true);
    });

    it('rejects an amount above the 10M cap', async () => {
      expect(await feeErrors('10000001')).toBe(true);
    });

    it('rejects 3-decimal-place precision', async () => {
      expect(await feeErrors('100.123')).toBe(true);
    });

    it('accepts a normal amount', async () => {
      expect(await feeErrors('25000.00')).toBe(false);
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
      expect(await profileErrors('-1')).toBe(true);
    });

    it('rejects an amount above the 10M cap', async () => {
      expect(await profileErrors('10000001')).toBe(true);
    });

    it('rejects 3-decimal-place precision', async () => {
      expect(await profileErrors('100.123')).toBe(true);
    });

    it('accepts a normal 2dp amount', async () => {
      expect(await profileErrors('15000.50')).toBe(false);
    });
  });

  describe('CreateTenantInvoiceDto.amount (R8-30)', () => {
    async function invoiceErrors(value: unknown) {
      const dto = plainToInstance(CreateTenantInvoiceDto, {
        amount: value,
        description: 'Subscription',
        due_date: '2026-07-15',
        clientRequestId: UUID,
      });
      const errors = await validate(dto);
      return errors.some((e) => e.property === 'amount');
    }

    it('rejects a negative amount', async () => {
      expect(await invoiceErrors('-1')).toBe(true);
    });

    it('rejects an amount above the 10M cap', async () => {
      expect(await invoiceErrors('10000001')).toBe(true);
    });

    it('rejects 3-decimal-place precision', async () => {
      expect(await invoiceErrors('99.999')).toBe(true);
    });

    it('accepts a normal amount', async () => {
      expect(await invoiceErrors('100.00')).toBe(false);
    });
  });

  describe('subscription-write operation identity and methods', () => {
    it('requires one client request UUID per tenant-invoice intent', async () => {
      const missing = plainToInstance(CreateTenantInvoiceDto, {
        amount: '100.00',
        description: 'Subscription',
        due_date: '2026-07-15',
      });
      expect((await validate(missing)).map((e) => e.property)).toContain(
        'clientRequestId',
      );
    });

    it('requires a stable transaction id and rejects arbitrary methods', async () => {
      const dto = plainToInstance(RecordSubscriptionPaymentDto, {
        amount: '100.00',
        method: 'invented_wallet',
      });
      const properties = (await validate(dto)).map((e) => e.property);
      expect(properties).toContain('method');
      expect(properties).toContain('transactionId');
    });
  });

  // R74: totalAmount feeds Math.round(totalAmount * 100) installment cents-math.
  // Without a cap / decimal constraint, an unbounded or non-finite value could be
  // persisted across installment rows.
  describe('CreatePaymentPlanDto.totalAmount (R74)', () => {
    async function planErrors(value: unknown) {
      const dto = plainToInstance(CreatePaymentPlanDto, {
        studentId: UUID,
        totalAmount: value,
        installmentsCount: 3,
        frequency: 'monthly',
        startDate: '2026-03-01',
        currency: 'KES',
      });
      const errors = await validate(dto);
      return errors.some((e) => e.property === 'totalAmount');
    }

    it('rejects an amount above the 10M cap', async () => {
      expect(await planErrors('10000001')).toBe(true);
    });

    it('rejects 3-decimal-place precision', async () => {
      expect(await planErrors('100.123')).toBe(true);
    });

    it('accepts a normal 2dp amount', async () => {
      expect(await planErrors('30000.50')).toBe(false);
    });
  });

  // R74: FinanceUpdateFeeStructureDto.amount mirrors its CREATE counterpart.
  describe('FinanceUpdateFeeStructureDto.amount (R74)', () => {
    async function feeErrors(value: unknown) {
      const dto = plainToInstance(FinanceUpdateFeeStructureDto, {
        amount: value,
      });
      const errors = await validate(dto);
      return errors.some((e) => e.property === 'amount');
    }

    it('rejects an amount above the 10M cap', async () => {
      expect(await feeErrors('10000001')).toBe(true);
    });

    it('rejects 3-decimal-place precision', async () => {
      expect(await feeErrors('100.123')).toBe(true);
    });

    it('accepts a normal 2dp amount', async () => {
      expect(await feeErrors('25000.00')).toBe(false);
    });
  });

  // R70: the accepted set MUST match the DB CHECK chk_payments_status exactly
  // (pending/completed/failed/cancelled/refunded/verified). A value the CHECK
  // rejects (previously 'paid'/'rejected'/'flagged') would pass @IsIn then raise
  // Postgres 23514 → unhandled 500. 'completed' is the payment money-received
  // state; 'paid' is an INVOICE status, never a payment status.
  describe('UpdatePaymentDto.status (R70 — aligned to chk_payments_status)', () => {
    async function statusErrors(value: unknown) {
      const dto = plainToInstance(UpdatePaymentDto, { status: value });
      const errors = await validate(dto);
      return errors.some((e) => e.property === 'status');
    }

    it('rejects an arbitrary status string', async () => {
      expect(await statusErrors('hacked')).toBe(true);
    });

    it('accepts every correction status that is safe on generic PATCH', async () => {
      for (const s of [
        'pending',
        'completed',
        'failed',
        'cancelled',
        'verified',
      ]) {
        expect(await statusErrors(s)).toBe(false);
      }
    });

    it('rejects values the DB CHECK forbids (would 500 on write)', async () => {
      for (const s of ['paid', 'rejected', 'flagged', 'refunded', 'success']) {
        expect(await statusErrors(s)).toBe(true);
      }
    });
  });

  // R85: payment_method/payment_reference/receipt_number map to VarChar(50/255/100)
  // columns. Without @MaxLength an overlong PATCH string reaches Postgres and
  // raises "value too long for type character varying(n)" → unhandled 500 instead
  // of a clean 400. Each cap must match its column width.
  describe('UpdatePaymentDto varchar length caps (R85)', () => {
    async function fieldErrors(field: string, value: unknown) {
      const dto = plainToInstance(UpdatePaymentDto, { [field]: value });
      const errors = await validate(dto);
      return errors.some((e) => e.property === field);
    }

    const cases: Array<[string, number]> = [
      ['payment_reference', 255],
      ['receipt_number', 100],
    ];

    for (const [field, max] of cases) {
      it(`rejects ${field} longer than ${max} chars`, async () => {
        expect(await fieldErrors(field, 'x'.repeat(max + 1))).toBe(true);
      });

      it(`accepts ${field} at exactly ${max} chars`, async () => {
        expect(await fieldErrors(field, 'x'.repeat(max))).toBe(false);
      });
    }

    it('accepts a canonical payment_method', async () => {
      expect(await fieldErrors('payment_method', 'mpesa')).toBe(false);
    });

    it('rejects a non-canonical payment_method even within the varchar cap', async () => {
      expect(await fieldErrors('payment_method', 'x'.repeat(50))).toBe(true);
    });

    it('rejects payment_method longer than the varchar cap', async () => {
      expect(await fieldErrors('payment_method', 'x'.repeat(51))).toBe(true);
    });
  });

  // Money columns store 2dp — sub-cent precision on a payment/refund amount
  // would silently round into the ledger, so the create/update DTOs cap decimals.
  describe('CreatePaymentDto.amount decimal precision', () => {
    async function amtErrors(value: unknown) {
      const dto = plainToInstance(CreatePaymentDto, { amount: value });
      const errors = await validate(dto);
      return errors.some((e) => e.property === 'amount');
    }

    it('rejects 3-decimal-place precision', async () => {
      expect(await amtErrors('100.123')).toBe(true);
    });

    it('accepts a normal 2dp amount', async () => {
      expect(await amtErrors('5000.50')).toBe(false);
    });
  });

  describe('UpdatePaymentDto.amount decimal precision', () => {
    async function amtErrors(value: unknown) {
      const dto = plainToInstance(UpdatePaymentDto, { amount: value });
      const errors = await validate(dto);
      return errors.some((e) => e.property === 'amount');
    }

    it('rejects 3-decimal-place precision', async () => {
      expect(await amtErrors('100.123')).toBe(true);
    });

    it('accepts a normal 2dp amount', async () => {
      expect(await amtErrors('5000.50')).toBe(false);
    });
  });

  describe('CreateRefundDto.amount decimal precision', () => {
    async function amtErrors(value: unknown) {
      const dto = plainToInstance(CreateRefundDto, { amount: value });
      const errors = await validate(dto);
      return errors.some((e) => e.property === 'amount');
    }

    it('rejects 3-decimal-place precision', async () => {
      expect(await amtErrors('100.123')).toBe(true);
    });

    it('accepts a normal 2dp amount', async () => {
      expect(await amtErrors('5000.50')).toBe(false);
    });
  });

  // A client-supplied `emails[]` fans out into an SMTP send; without a cap the
  // per-invoice reminder becomes an unbounded outbound-mail relay through the
  // school mail server.
  describe('SendInvoiceReminderDto.emails cap', () => {
    async function emailsErrors(list: string[]) {
      const dto = plainToInstance(SendInvoiceReminderDto, { emails: list });
      const errors = await validate(dto);
      return errors.some((e) => e.property === 'emails');
    }

    it('rejects more than 25 recipients (@ArrayMaxSize)', async () => {
      const list = Array.from({ length: 26 }, (_, i) => `p${i}@example.com`);
      expect(await emailsErrors(list)).toBe(true);
    });

    it('accepts exactly 25 recipients', async () => {
      const list = Array.from({ length: 25 }, (_, i) => `p${i}@example.com`);
      expect(await emailsErrors(list)).toBe(false);
    });
  });

  // R122 / INV-MONEY: money is a transport STRING. A JSON number cannot express
  // every 2dp value exactly (0.1 + 0.2, 725.55, …), so accepting one would let a
  // rounded amount reach a Decimal(15,2) column. Each money DTO must reject it.
  describe('money must arrive as an exact decimal string, never a JSON number', () => {
    const numeric: Array<[string, () => object]> = [
      [
        'InvoiceItemDto.amount',
        () =>
          plainToInstance(InvoiceItemDto, {
            description: 'Tuition',
            amount: 15000.5,
          }),
      ],
      [
        'FinanceCreateFeeStructureDto.amount',
        () =>
          plainToInstance(FinanceCreateFeeStructureDto, {
            name: 'Tuition Fee - Term 1',
            category: 'tuition',
            academic_year_id: UUID,
            amount: 25000,
          }),
      ],
      [
        'CreatePaymentDto.amount',
        () => plainToInstance(CreatePaymentDto, { amount: 5000.5 }),
      ],
      [
        'CreateRefundDto.amount',
        () => plainToInstance(CreateRefundDto, { amount: 5000.5 }),
      ],
      [
        'CreatePaymentPlanDto.totalAmount',
        () =>
          plainToInstance(CreatePaymentPlanDto, {
            studentId: UUID,
            totalAmount: 30000.5,
            installmentsCount: 3,
            frequency: 'monthly',
            startDate: '2026-03-01',
            currency: 'KES',
          }),
      ],
    ];

    for (const [label, build] of numeric) {
      it(`rejects a JSON number for ${label}`, async () => {
        const property = label.split('.')[1];
        const errors = await validate(build());
        expect(errors.some((e) => e.property === property)).toBe(true);
      });
    }
  });

  describe('fee reminder delivery-channel contracts', () => {
    it('rejects multiple channels that singular storage would discard', async () => {
      const dto = plainToInstance(CreateFeeReminderRuleDto, {
        name: 'Tagged W007 rule',
        trigger_type: 'before_due',
        days_offset: 3,
        channels: ['sms', 'email'],
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors.some((error) => error.property === 'channels')).toBe(true);
    });

    it('preserves one supported channel on create and update', async () => {
      for (const dto of [
        plainToInstance(CreateFeeReminderRuleDto, {
          name: 'Tagged W007 rule',
          trigger_type: 'on_due',
          days_offset: 0,
          channels: ['email'],
        }),
        plainToInstance(UpdateFeeReminderRuleDto, { channels: ['sms'] }),
      ]) {
        expect(await validate(dto)).toEqual([]);
      }
    });

    it('rejects in_app while preserving implemented invoice reminder channels', async () => {
      const unsupported = plainToInstance(SendInvoiceReminderDto, {
        channel: 'in_app',
      });
      const supported = plainToInstance(SendInvoiceReminderDto, {
        channel: 'email',
      });
      expect((await validate(unsupported)).length).toBeGreaterThan(0);
      expect(await validate(supported)).toEqual([]);
    });
  });
});
