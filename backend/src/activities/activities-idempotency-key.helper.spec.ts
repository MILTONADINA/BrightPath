import { BadRequestException } from '@nestjs/common';
import { requireActivityIdempotencyKey } from './activities-idempotency-key.helper';

describe('requireActivityIdempotencyKey', () => {
  it('returns the Idempotency-Key header', () => {
    expect(
      requireActivityIdempotencyKey({ 'idempotency-key': 'op-12345678' }),
    ).toBe('op-12345678');
  });

  it('accepts the legacy x-idempotency-key header and takes the first of many', () => {
    expect(
      requireActivityIdempotencyKey({ 'x-idempotency-key': 'legacy-key-1' }),
    ).toBe('legacy-key-1');
    expect(
      requireActivityIdempotencyKey({
        'idempotency-key': ['first-key-01', 'second-key-2'] as never,
      }),
    ).toBe('first-key-01');
  });

  it.each([
    ['missing', {}],
    ['empty', { 'idempotency-key': '' }],
    ['too short', { 'idempotency-key': 'short' }],
    ['too long', { 'idempotency-key': 'k'.repeat(129) }],
    ['unsafe characters', { 'idempotency-key': 'key with spaces!' }],
  ])('rejects a %s key with 400', (_name, headers) => {
    expect(() => requireActivityIdempotencyKey(headers)).toThrow(
      BadRequestException,
    );
  });
});
