import { UnauthorizedException } from '@nestjs/common';
import {
  requireCallerIdentity,
  requireCallerUserId,
} from './require-caller-identity.helper';

describe('require-caller-identity', () => {
  it('returns the verified subject and tenant', () => {
    expect(
      requireCallerIdentity({ user: { sub: 'u1', tenant_id: 't1' } }),
    ).toEqual({ userId: 'u1', tenantId: 't1' });
    expect(requireCallerUserId({ user: { sub: 'u1' } })).toBe('u1');
  });

  it.each([
    ['no user', {}],
    ['null user', { user: null }],
    ['empty sub', { user: { sub: '', tenant_id: 't1' } }],
    ['no sub', { user: { tenant_id: 't1' } }],
  ])('401s on %s', (_name, req) => {
    expect(() => requireCallerUserId(req)).toThrow(UnauthorizedException);
    expect(() => requireCallerIdentity(req)).toThrow(UnauthorizedException);
  });

  it.each([
    ['no tenant', { user: { sub: 'u1' } }],
    ['null tenant', { user: { sub: 'u1', tenant_id: null } }],
    ['empty tenant', { user: { sub: 'u1', tenant_id: '' } }],
  ])('401s on %s', (_name, req) => {
    expect(() => requireCallerIdentity(req)).toThrow(UnauthorizedException);
    expect(requireCallerUserId(req)).toBe('u1');
  });
});
