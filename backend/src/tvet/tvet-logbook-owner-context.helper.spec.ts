import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import {
  normalizeLogbookOwner,
  routeOwnerContext,
} from './tvet-logbook-owner-context.helper';

// INV-TENANCY-012: the logbook owner context must never carry an actor or
// tenant of ''.
describe('routeOwnerContext', () => {
  const user = { sub: 'user-1', tenant_id: 'tenant-1' };

  it('builds the context from the roles that authorized the route', () => {
    expect(
      routeOwnerContext({
        user,
        userRoles: ['STUDENT', 'LIBRARIAN'],
        authorizedRoles: ['STUDENT'],
      }),
    ).toEqual({
      userId: 'user-1',
      tenantId: 'tenant-1',
      userRoles: ['STUDENT'],
    });
  });

  it('falls back to userRoles when RolesGuard never ran', () => {
    expect(
      routeOwnerContext({ user, userRoles: ['TEACHER'] }).userRoles,
    ).toEqual(['TEACHER']);
  });

  it.each([
    ['no user', undefined],
    ['no sub', { tenant_id: 'tenant-1' }],
    ['an empty sub', { sub: '', tenant_id: 'tenant-1' }],
  ])('refuses with 401 for %s instead of userId ""', (_name, u) => {
    expect(() => routeOwnerContext({ user: u })).toThrow(UnauthorizedException);
  });

  it.each([
    ['no tenant', { sub: 'user-1' }],
    ['an empty tenant', { sub: 'user-1', tenant_id: '' }],
  ])('refuses with 403 for %s instead of tenantId ""', (_name, u) => {
    expect(() => routeOwnerContext({ user: u })).toThrow(ForbiddenException);
  });
});

describe('normalizeLogbookOwner', () => {
  it('maps a bare tenant string to a tenant-only scope with no fabricated actor', () => {
    const owner = normalizeLogbookOwner('tenant-1');
    expect(owner).toEqual({ tenantId: 'tenant-1' });
    expect(owner).not.toHaveProperty('userId');
  });

  it('passes a full ownership context through unchanged', () => {
    const ctx = { userId: 'u', tenantId: 't', userRoles: ['ADMIN'] };
    expect(normalizeLogbookOwner(ctx)).toBe(ctx);
  });
});
