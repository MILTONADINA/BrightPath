import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FinanceQuarantinePageQueryDto } from './finance-quarantine-page.dto';

describe('FinanceQuarantinePageQueryDto', () => {
  it('accepts only an exact bounded decimal limit and bounded opaque cursor', async () => {
    const valid = plainToInstance(FinanceQuarantinePageQueryDto, {
      limit: '25',
      after: 'opaque',
    });
    await expect(validate(valid)).resolves.toHaveLength(0);
    expect(valid.limit).toBe(25);

    for (const limit of ['25junk', '1.5', '-1', '0', '101', ' 25']) {
      const invalid = plainToInstance(FinanceQuarantinePageQueryDto, {
        limit,
      });
      expect(await validate(invalid)).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ property: 'limit' }),
        ]),
      );
    }
  });
});
