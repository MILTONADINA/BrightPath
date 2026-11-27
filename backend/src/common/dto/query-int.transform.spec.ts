import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PageWindowQueryDto } from './page-window.dto';
import { PaginationQueryDto } from './pagination.dto';
import { queryInt } from './query-int.transform';

describe('queryInt', () => {
  it('parses a scalar query string', () => {
    expect(queryInt('25')).toBe(25);
  });

  it('passes a number through', () => {
    expect(queryInt(7)).toBe(7);
  });

  it.each([['1abc'], ['1.9'], [''], [' 1'], ['-1'], ['1e3'], ['0x10']])(
    'is NaN for the non-integer string %p (parseInt would truncate it)',
    (value) => {
      expect(queryInt(value)).toBeNaN();
    },
  );

  it.each([[['1', '2']], [{ a: 1 }], [undefined], [null], [true]])(
    'is NaN for the non-scalar %p',
    (value) => {
      expect(queryInt(value)).toBeNaN();
    },
  );
});

describe.each([
  ['PageWindowQueryDto', PageWindowQueryDto],
  ['PaginationQueryDto', PaginationQueryDto],
] as const)('%s repeated query keys', (_name, Dto) => {
  const errorsFor = (plain: Record<string, unknown>) =>
    validate(plainToInstance(Dto, plain));

  it('accepts a single limit', async () => {
    await expect(errorsFor({ limit: '10' })).resolves.toHaveLength(0);
  });

  it('rejects ?limit=1&limit=2 (an array must not parse as "1,2" -> 1)', async () => {
    const errors = await errorsFor({ limit: ['1', '2'] });
    expect(errors.map((e) => e.property)).toContain('limit');
  });

  it.each(['1abc', '1.9'])('rejects ?limit=%s', async (limit) => {
    const errors = await errorsFor({ limit });
    expect(errors.map((e) => e.property)).toContain('limit');
  });

  it('rejects ?page=1&page=2', async () => {
    const errors = await errorsFor({ page: ['1', '2'] });
    expect(errors.map((e) => e.property)).toContain('page');
  });
});
