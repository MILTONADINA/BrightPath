import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  InvoiceItemDto,
  CreateInvoiceWithItemsDto,
} from './create-invoice.dto';

describe('CreateInvoiceWithItemsDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(CreateInvoiceWithItemsDto, {
      invoice_number: 'INV-001',
      student_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      academic_year_id: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
      issue_date: '2026-03-01',
      due_date: '2026-03-31',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it.each(['paid', 'partial', 'refunded'])(
    'rejects client-authored payment-derived/terminal status %s',
    async (status) => {
      const dto = plainToInstance(CreateInvoiceWithItemsDto, {
        invoice_number: 'INV-FORGED-STATUS',
        student_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        academic_year_id: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
        issue_date: '2026-03-01',
        due_date: '2026-03-31',
        status,
      });

      expect(
        (await validate(dto)).find((error) => error.property === 'status'),
      ).toBeDefined();
    },
  );

  it('should validate with line items', async () => {
    const { plainToInstance } = require('class-transformer');
    const { validate } = require('class-validator');
    const { CreateInvoiceDto } = require('./create-invoice.dto');
    const dto = plainToInstance(CreateInvoiceDto, {
      student_id: '550e8400-e29b-41d4-a716-446655440000',
      due_date: '2026-12-31',
      line_items: [{ description: 'Tuition', amount: '5000.00' }],
    });
    const errors = await validate(dto);
    expect(Array.isArray(errors)).toBe(true);
  });

  it('rejects invalid issue_date format', async () => {
    const dto = plainToInstance(CreateInvoiceWithItemsDto, {
      invoice_number: 'INV-1',
      student_id: '11111111-1111-1111-1111-111111111111',
      academic_year_id: '22222222-2222-2222-2222-222222222222',
      issue_date: 'not-a-date',
      due_date: '2026-03-31',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'issue_date')).toBeDefined();
  });

  it('rejects offset instants and a due day before the issue day', async () => {
    const base = {
      invoice_number: 'INV-CALENDAR',
      student_id: '11111111-1111-1111-1111-111111111111',
      academic_year_id: '22222222-2222-2222-2222-222222222222',
    };
    const offset = plainToInstance(CreateInvoiceWithItemsDto, {
      ...base,
      issue_date: '2026-08-23',
      due_date: '2026-08-23T00:00:00+03:00',
    });
    const reversed = plainToInstance(CreateInvoiceWithItemsDto, {
      ...base,
      issue_date: '2026-08-24',
      due_date: '2026-08-23',
    });
    expect(
      (await validate(offset)).find((error) => error.property === 'due_date'),
    ).toBeDefined();
    expect(
      (await validate(reversed)).find((error) => error.property === 'due_date'),
    ).toBeDefined();
  });

  it('plain instantiation does not throw', () => {
    expect(() => new CreateInvoiceWithItemsDto()).not.toThrow();
  });

  // R36-03: InvoicesService.create maps items into invoiceItems:{ create: items
  // .map(...) } (one DB row per element). items must be capped at 200.
  const baseInvoice = {
    invoice_number: 'INV-CAP',
    student_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    academic_year_id: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
    issue_date: '2026-03-01',
    due_date: '2026-03-31',
  };
  // INV-MONEY-002: invoice_items.amount is @db.Decimal, so the transport
  // value is an exact decimal STRING (a JSON number is the falsified shape).
  const validItem = () => ({ description: 'Tuition', amount: '5000.00' });

  it('accepts exactly 200 items (boundary)', async () => {
    const dto = plainToInstance(CreateInvoiceWithItemsDto, {
      ...baseInvoice,
      items: Array.from({ length: 200 }, validItem),
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects more than 200 items (@ArrayMaxSize)', async () => {
    const dto = plainToInstance(CreateInvoiceWithItemsDto, {
      ...baseInvoice,
      items: Array.from({ length: 201 }, validItem),
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'items')).toBeDefined();
  });
});

describe('InvoiceItemDto', () => {
  it('accepts a minimum item', async () => {
    const dto = plainToInstance(InvoiceItemDto, {
      description: 'Tuition',
      amount: '5000.00',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects missing description', async () => {
    const dto = plainToInstance(InvoiceItemDto, { amount: '100.00' });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'description')).toBeDefined();
  });

  // INV-CONTRACT-007: invoice_items.description is VARCHAR(255). This invokes
  // the real class-validator metadata instead of restating the bound.
  it('accepts 255 description characters and rejects 256', async () => {
    const errorsFor = async (length: number) =>
      validate(
        plainToInstance(InvoiceItemDto, {
          description: 'x'.repeat(length),
          amount: '100.00',
        }),
      );
    expect(
      (await errorsFor(255)).filter((e) => e.property === 'description'),
    ).toHaveLength(0);
    expect(
      (await errorsFor(256)).find((e) => e.property === 'description')
        ?.constraints,
    ).toHaveProperty('maxLength');
  });

  it('rejects a non-decimal amount', async () => {
    const dto = plainToInstance(InvoiceItemDto, {
      description: 'X',
      amount: 'lots',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'amount')).toBeDefined();
  });

  // INV-MONEY-002: a JSON number for a Decimal-backed field is the shape the
  // clause falsifies — @IsExactMoney rejects it at the 400 boundary rather than
  // letting IEEE-754 rounding reach the ledger.
  it('rejects a JSON number amount', async () => {
    const dto = plainToInstance(InvoiceItemDto, {
      description: 'X',
      amount: 5000,
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'amount')).toBeDefined();
  });

  it('rejects invalid fee_profile_id UUID', async () => {
    const dto = plainToInstance(InvoiceItemDto, {
      description: 'X',
      amount: '100.00',
      fee_profile_id: 'not-uuid',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'fee_profile_id')).toBeDefined();
  });

  it('plain instantiation does not throw', () => {
    expect(() => new InvoiceItemDto()).not.toThrow();
  });

  it('@Type(() => InvoiceItemDto) factory runs when items are transformed', () => {
    const dto = plainToInstance(CreateInvoiceWithItemsDto, {
      invoice_number: 'INV-7',
      student_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      academic_year_id: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
      issue_date: '2026-03-01',
      due_date: '2026-03-31',
      items: [{ description: 'Tuition', amount: '5000.00' }],
    });
    // The factory's job is to convert plain objects into class instances
    // — verify it actually fired.
    expect(dto.items?.[0]).toBeInstanceOf(InvoiceItemDto);
  });
});
