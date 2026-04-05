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
});
