import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FinancialInvoiceListQueryDto } from './financial-list-query.dto';

describe('FinancialInvoiceListQueryDto status contract', () => {
  async function statusErrors(status: unknown) {
    const dto = plainToInstance(FinancialInvoiceListQueryDto, { status });
    const errors = await validate(dto);
    return {
      dto,
      errors: errors.filter((error) => error.property === 'status'),
    };
  }

  it('accepts and preserves a canonical multi-status filter', async () => {
    const { dto, errors } = await statusErrors('pending,partial,overdue');

    expect(errors).toHaveLength(0);
    expect(dto.status).toBe('pending,partial,overdue');
  });

  it('normalizes harmless case and surrounding token whitespace', async () => {
    const { dto, errors } = await statusErrors(' Pending, overdue ');

    expect(errors).toHaveLength(0);
    expect(dto.status).toBe('pending,overdue');
  });

  it.each([
    ['a typo', 'pendng'],
    ['an empty token', 'pending,,overdue'],
    ['only whitespace', '   '],
    ['a duplicate', 'pending,pending'],
  ])(
    'rejects %s instead of returning a plausible empty page',
    async (_, value) => {
      const { errors } = await statusErrors(value);
      expect(errors).toHaveLength(1);
    },
  );
});
