import { UnauthorizedException } from '@nestjs/common';
import { requireRequestUserId } from './request-user-id';

describe('requireRequestUserId', () => {
  it('returns the authenticated subject', () => {
    expect(requireRequestUserId({ user: { sub: 'u-1' } })).toBe('u-1');
  });

  it.each([
    ['no user', {}],
    ['null user', { user: null }],
    ['no sub', { user: {} }],
    ['an empty sub', { user: { sub: '' } }],
  ])('throws a 401 for %s', (_label, req) => {
    expect(() => requireRequestUserId(req)).toThrow(UnauthorizedException);
  });
});
