import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateBookDto, UpdateBookDto } from './library.dto';

/**
 * Regression guard for the "Unbounded money DTOs" audit finding (MED): the book
 * purchase_price field used a bare @IsNumber() while persisting to a Decimal
 * column (books.purchase_price — db.Decimal(10,2)). It stays @IsOptional() but
 * must be bounded (0 .. 10M, max 2 decimals) when present, matching the finance
 * module's policy.
 */
describe('library book DTO money bounds (purchase_price)', () => {
  const createBase = {
    organization_id: '11111111-2222-4333-8444-555555555555',
    title: 'Introduction to Algorithms',
    category: 'textbook',
  };

  async function createErrorsFor(value: unknown) {
    const dto = plainToInstance(CreateBookDto, {
      ...createBase,
      purchase_price: value,
    });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === 'purchase_price');
  }

  async function updateErrorsFor(value: unknown) {
    const dto = plainToInstance(UpdateBookDto, { purchase_price: value });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === 'purchase_price');
  }

  describe.each([
    ['CreateBookDto', createErrorsFor],
    ['UpdateBookDto', updateErrorsFor],
  ] as const)('%s.purchase_price', (_name, errorsFor) => {
    it('rejects a negative value', async () => {
      expect(await errorsFor(-1)).not.toHaveLength(0);
    });

    it('rejects a value over the 10M cap', async () => {
      expect(await errorsFor(10_000_001)).not.toHaveLength(0);
    });

    it('rejects a value with more than 2 decimal places', async () => {
      expect(await errorsFor(50.123)).not.toHaveLength(0);
    });

    it('accepts a normal in-bounds value', async () => {
      expect(await errorsFor(49.99)).toHaveLength(0);
    });

    it('accepts an omitted value (optional)', async () => {
      expect(await errorsFor(undefined)).toHaveLength(0);
    });
  });
});
