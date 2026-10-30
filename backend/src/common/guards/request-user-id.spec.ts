import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import {
  requireRequestTenantId,
  requireRequestUserId,
} from './request-user-id';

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

describe('requireRequestTenantId', () => {
  it('returns the caller tenant', () => {
    expect(requireRequestTenantId({ user: { tenant_id: 't-1' } })).toBe('t-1');
  });

  it.each([
    ['no user', {}],
    ['null user', { user: null }],
    ['no tenant', { user: {} }],
    ['an empty tenant', { user: { tenant_id: '' } }],
  ])('refuses %s with a 403, never an empty string', (_label, req) => {
    expect(() => requireRequestTenantId(req)).toThrow(ForbiddenException);
  });
});
