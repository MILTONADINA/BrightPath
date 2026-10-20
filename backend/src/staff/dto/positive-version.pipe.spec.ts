import { BadRequestException } from '@nestjs/common';
import { PositiveVersionPipe } from './positive-version.pipe';

describe('PositiveVersionPipe', () => {
  const pipe = new PositiveVersionPipe();

  it.each([
    ['1', 1],
    ['12', 12],
    ['2147483647', 2147483647],
  ])('accepts %s', (raw, expected) => {
    expect(pipe.transform(raw)).toBe(expected);
  });

  it.each([
    '0',
    '-1',
    '01',
    '1.5',
    '1e3',
    ' 1',
    '',
    'abc',
    '2147483648',
    '99999999999',
  ])('refuses %p with a 400', (raw) => {
    expect(() => pipe.transform(raw)).toThrow(BadRequestException);
  });
});
