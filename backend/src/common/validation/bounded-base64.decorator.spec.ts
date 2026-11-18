import 'reflect-metadata';
import { validateSync } from 'class-validator';
import { IsBoundedBase64, isBoundedBase64 } from './bounded-base64.decorator';

describe('isBoundedBase64', () => {
  it.each([
    ['empty string', '', true],
    ['unpadded multiple of 4', 'QUJD', true],
    ['one pad', 'QUI=', true],
    ['two pad', 'QQ==', true],
    ['plus and slash', 'a+/b', true],
    ['not a string', 123, false],
    ['null', null, false],
    ['bad length', 'QUJDR', false],
    ['bad char', 'QU*D', false],
    ['url-safe alphabet', 'QU-_', false],
    ['only padding', '====', false],
    ['padding in the middle', 'QQ==QUJD', false],
  ])('%s', (_n, value, ok) => {
    expect(isBoundedBase64(value, 100)).toBe(ok);
  });
  it('checks the bound before scanning characters', () => {
    expect(isBoundedBase64('QUJD', 3)).toBe(false);
    expect(isBoundedBase64('QUJD', 4)).toBe(true);
  });
  it('rejects multi-megabyte input quickly without a stack overflow', () => {
    expect(isBoundedBase64('A'.repeat(8_000_000), 1000)).toBe(false);
    expect(isBoundedBase64('A'.repeat(4_000_000), 8_000_000)).toBe(true);
  });
});

describe('IsBoundedBase64', () => {
  class Dto {
    @IsBoundedBase64(8)
    data!: unknown;
    @IsBoundedBase64(4, { message: 'custom' })
    other!: unknown;
  }
  const run = (o: Partial<Dto>) => {
    const d = Object.assign(new Dto(), { data: 'QUJD', other: 'QUJD' }, o);
    return validateSync(d);
  };
  it('accepts valid bounded base64', () => {
    expect(run({})).toEqual([]);
  });
  it('rejects oversize and non-base64 with the bound in the message', () => {
    const errs = run({ data: 'QUJDQUJDQUJD' });
    expect(errs).toHaveLength(1);
    expect(errs[0].constraints).toEqual({
      isBoundedBase64: 'data must be base64 of at most 8 characters',
    });
    expect(run({ data: 'not base64!' })).toHaveLength(1);
  });
  it('honours custom validation options', () => {
    expect(run({ other: 'x' })[0].constraints).toEqual({
      isBoundedBase64: 'custom',
    });
  });
});
