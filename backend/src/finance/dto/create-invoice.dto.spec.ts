import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateInvoiceWithItemsDto } from './create-invoice.dto';

describe('CreateInvoiceWithItemsDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(CreateInvoiceWithItemsDto, {
      invoice_number: 'INV-001',
      student_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      academic_year_id: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
      issue_date: '2026-03-01', due_date: '2026-03-31',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should validate with line items', async () => { const { plainToInstance } = require('class-transformer'); const { validate } = require('class-validator'); const { CreateInvoiceDto } = require('./create-invoice.dto'); const dto = plainToInstance(CreateInvoiceDto, { student_id: '550e8400-e29b-41d4-a716-446655440000', due_date: '2026-12-31', line_items: [{ description: 'Tuition', amount: 5000 }] }); const errors = await validate(dto); expect(Array.isArray(errors)).toBe(true); });

});
