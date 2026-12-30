import { ForbiddenException } from '@nestjs/common';
import {
  narrowPreloadScopeToAdmitted,
  resolveOfflinePreloadScope,
  resolveOfflinePreloadTenant,
} from './offline-preload-scope.helper';

describe('offline preload scope', () => {
  const prismaWith = (profile: unknown, roles: unknown[] = []) =>
    ({
      profiles: { findUnique: jest.fn().mockResolvedValue(profile) },
      user_roles: { findMany: jest.fn().mockResolvedValue(roles) },
    }) as never;

  it('reads the tenant from the caller profile only', async () => {
    const p = prismaWith({ tenant_id: 't1' });
    expect(await resolveOfflinePreloadTenant(p, 'u1')).toBe('t1');
    expect(
      (p as never as { profiles: { findUnique: jest.Mock } }).profiles
        .findUnique,
    ).toHaveBeenCalledWith({
      where: { id: 'u1' },
      select: { tenant_id: true },
    });
    expect(
      await resolveOfflinePreloadTenant(prismaWith(null), 'u1'),
    ).toBeNull();
    expect(
      await resolveOfflinePreloadTenant(prismaWith({ tenant_id: null }), 'u1'),
    ).toBeNull();
  });

  it('returns null when the caller has no tenant, without reading roles', async () => {
    const p = prismaWith(null);
    expect(await resolveOfflinePreloadScope(p, 'u1')).toBeNull();
    expect(
      (p as never as { user_roles: { findMany: jest.Mock } }).user_roles
        .findMany,
    ).not.toHaveBeenCalled();
  });

  it('refuses a tenant member whose roles do not authorize preload', async () => {
    const p = prismaWith({ tenant_id: 't1' }, [
      { role: 'student', organization_id: 'org-1' },
    ]);
    await expect(resolveOfflinePreloadScope(p, 'u1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('derives the school scope from the roles that authorize preload, within the tenant', async () => {
    const p = prismaWith({ tenant_id: 't1' }, [
      { role: 'teacher', organization_id: 'org-1' },
      { role: 'student', organization_id: 'org-9' },
    ]);
    const scope = await resolveOfflinePreloadScope(p, 'u1');
    expect(scope?.tenantId).toBe('t1');
    expect(scope?.organizationScope.organizationIds).toEqual(['org-1']);
    expect(scope?.organizationScope.tenantWide).toBe(false);
    const call = (p as never as { user_roles: { findMany: jest.Mock } })
      .user_roles.findMany.mock.calls[0][0];
    expect(JSON.stringify(call)).toContain('t1');
  });
});

describe('narrowPreloadScopeToAdmitted', () => {
  it('turns a tenant-wide scope into the explicit admitted school list', () => {
    expect(
      narrowPreloadScopeToAdmitted({ tenantWide: true, organizationIds: [] }, [
        'a',
        'b',
        'a',
      ]),
    ).toEqual({
      tenantWide: false,
      organizationIds: ['a', 'b'],
    });
  });

  it('intersects a school scope with the admitted schools and never widens', () => {
    expect(
      narrowPreloadScopeToAdmitted(
        { tenantWide: false, organizationIds: ['a', 'c'] },
        ['a', 'b'],
      ),
    ).toEqual({
      tenantWide: false,
      organizationIds: ['a'],
    });
    expect(
      narrowPreloadScopeToAdmitted(
        { tenantWide: false, organizationIds: ['a'] },
        [],
      ),
    ).toEqual({
      tenantWide: false,
      organizationIds: [],
    });
  });
});
