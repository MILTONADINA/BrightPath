import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateInvoiceDto } from './financial-invoice.dto';

describe('CreateInvoiceDto.description column contract', () => {
  async function descriptionErrors(length: number) {
    return (
      await validate(
        plainToInstance(CreateInvoiceDto, {
          description: 'x'.repeat(length),
        }),
      )
    ).filter((error) => error.property === 'description');
  }

  // INV-CONTRACT-007 / INV-VERIFY-013: this second invoice endpoint writes the
  // same invoice_items.description VARCHAR(255) column as finance/InvoiceItemDto.
  it('accepts 255 characters and rejects 256 through real DTO validation', async () => {
    expect(await descriptionErrors(255)).toHaveLength(0);
    expect((await descriptionErrors(256))[0]?.constraints).toHaveProperty(
      'maxLength',
    );
  });
});
