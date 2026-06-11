import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AssetsQueryDto } from './assets.dto';

/**
 * F-021: GET /assets?limit=abc previously returned a 500 leaking the raw
 * Prisma query (it flowed through to `take: NaN`), and limit=-5 was accepted
 * (`take: -5`). page/limit are now bounded integers, so bad input is a 400 at
 * the ValidationPipe — never a Prisma error.
 */
describe('AssetsQueryDto (F-021)', () => {
  async function errorsFor(query: Record<string, unknown>) {
    const dto = plainToInstance(AssetsQueryDto, query, {
      // Mirror the global ValidationPipe's transform:true.
      enableImplicitConversion: false,
    });
    return validate(dto);
  }

  it('rejects a non-numeric limit (limit=abc) -> validation error, not 500', async () => {
    const errors = await errorsFor({ limit: 'abc' });
    expect(errors.some((e) => e.property === 'limit')).toBe(true);
  });

  it('rejects a negative limit (limit=-5)', async () => {
    const errors = await errorsFor({ limit: '-5' });
    expect(errors.some((e) => e.property === 'limit')).toBe(true);
  });

  it('rejects a limit above 100', async () => {
    const errors = await errorsFor({ limit: '500' });
    expect(errors.some((e) => e.property === 'limit')).toBe(true);
  });

  it('rejects a non-numeric / zero page', async () => {
    expect((await errorsFor({ page: 'xyz' })).length).toBeGreaterThan(0);
    expect((await errorsFor({ page: '0' })).length).toBeGreaterThan(0);
  });

  it('accepts valid bounded numeric input', async () => {
    const dto = plainToInstance(AssetsQueryDto, { page: '2', limit: '50' });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
    expect(dto.page).toBe(2);
    expect(dto.limit).toBe(50);
  });

  it('accepts an empty query (page/limit optional)', async () => {
    const errors = await errorsFor({});
    expect(errors).toHaveLength(0);
  });
});
