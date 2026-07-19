import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { OverageInvoiceDto } from './overage-invoice.dto';

describe('OverageInvoiceDto.items cap', () => {
  const item = () => ({
    description: 'Overage',
    quantity: 1,
    unit_price: 10,
    amount: 10,
  });

  async function itemsErrors(count: number) {
    const dto = plainToInstance(OverageInvoiceDto, {
      items: Array.from({ length: count }, item),
    });
    const errors = await validate(dto);
    return errors.some((e) => e.property === 'items');
  }

  it('rejects an empty items array (@ArrayMinSize)', async () => {
    expect(await itemsErrors(0)).toBe(true);
  });

  // Each item persists a subscription_invoices row; without a cap the nested
  // array is an amplified-write vector.
  it('rejects more than 200 items (@ArrayMaxSize)', async () => {
    expect(await itemsErrors(201)).toBe(true);
  });

  it('accepts exactly 200 items', async () => {
    expect(await itemsErrors(200)).toBe(false);
  });
});
