import { BadRequestException } from '@nestjs/common';
import { LmsChainIdPipe } from './lms-chain-id.pipe';

describe('the governed record chain id param', () => {
  const pipe = new LmsChainIdPipe();

  it.each([
    '00000000-0000-4000-8000-000000000001',
    'low-end Android:offline_grading',
  ])('keeps the chain id %s unchanged', (value) => {
    expect(pipe.transform(value)).toBe(value);
  });

  it.each([
    ['an empty string', ''],
    ['more than 200 characters', 'a'.repeat(201)],
    ['a control character', 'a\u0000b'],
    ['a repeated param', ['a', 'b']],
    ['an object', { g36: [] }],
    ['nothing', undefined],
  ])('refuses %s', (_name, value) => {
    expect(() => pipe.transform(value)).toThrow(BadRequestException);
  });
});
