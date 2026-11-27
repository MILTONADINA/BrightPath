import { ForbiddenException } from '@nestjs/common';
import {
  assertTenantWideOrganizationScope,
  assertActorScopedToOrganization,
  assertScopeCoversOrganization,
  organizationRecordScopeWhere,
  requiredOrganizationRecordScopeWhere,
  resolveActorCapabilityOrganizationScope,
  resolveActorOrganizationScope,
  resolveActorRoleRows,
  rolesEffectiveInOrganization,
  roleRowsAuthorizingCapabilities,
  scopeCoversOrganization,
  scopeCoversRecordOrganization,
  scopeFromRoleRows,
} from './organization-scope.helper';

/**
 * INV-TENANCY-002 — a capability and the school it applies to come from the
 * SAME `user_roles` row. These tests pin the primitive every authorization read
 * in the repo now shares.
 */
describe('organization scope primitives', () => {
  it('requires the authorizing row itself to carry tenant-wide scope', () => {
    expect(() =>
      assertTenantWideOrganizationScope({
        tenantWide: false,
        organizationIds: ['school-a'],
      }),
    ).toThrow(ForbiddenException);
    expect(() =>
      assertTenantWideOrganizationScope({
        tenantWide: true,
        organizationIds: [],
      }),
    ).not.toThrow();
  });
  const prismaWith = (rows: unknown[]) =>
    ({
      user_roles: { findMany: jest.fn().mockResolvedValue(rows) },
    }) as never;

  it('reads organization_id alongside role — a role alone cannot name a school', async () => {
    const prisma = prismaWith([]);
    await resolveActorRoleRows(prisma, 't1', 'u1');
    const args = (prisma as unknown as { user_roles: { findMany: jest.Mock } })
      .user_roles.findMany.mock.calls[0][0];
    expect(args.select).toEqual({ role: true, organization_id: true });
    expect(args.distinct).toEqual(['role', 'organization_id']);
    expect(args.where).toEqual({ user_id: 'u1', tenant_id: 't1' });
    expect(args).not.toHaveProperty('take');
  });

  it('fails closed when the tenant or the caller is missing', async () => {
    await expect(
      resolveActorRoleRows(prismaWith([]), '', 'u1'),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      resolveActorRoleRows(prismaWith([]), 't1', ''),
    ).rejects.toThrow(ForbiddenException);
  });

  it('treats organization_id IS NULL as the only tenant-wide grant', () => {
    expect(
      scopeFromRoleRows([{ role: 'owner', organization_id: null }]),
    ).toEqual({ tenantWide: true, organizationIds: [] });
    expect(
      scopeFromRoleRows([
        { role: 'admin', organization_id: 'school-a' },
        { role: 'teacher', organization_id: 'school-a' },
      ]),
    ).toEqual({ tenantWide: false, organizationIds: ['school-a'] });
  });

  it('refuses a school-A row authority over school B', () => {
    const scope = scopeFromRoleRows([
      { role: 'admin', organization_id: 'school-a' },
    ]);
    expect(scopeCoversOrganization(scope, 'school-a')).toBe(true);
    expect(scopeCoversOrganization(scope, 'school-b')).toBe(false);
    // A tenant-wide TARGET needs tenant-wide authority.
    expect(scopeCoversOrganization(scope, null)).toBe(false);
    expect(() => assertScopeCoversOrganization(scope, 'school-b')).toThrow(
      ForbiddenException,
    );
  });

  it('separates tenant-wide AUTHORITY from tenant-wide CONTENT', () => {
    const scope = scopeFromRoleRows([
      { role: 'admin', organization_id: 'school-a' },
    ]);
    // A record filed under no school belongs to the whole tenant…
    expect(scopeCoversRecordOrganization(scope, null)).toBe(true);
    // …but a role row filed under no school is a grant they cannot touch.
    expect(scopeCoversOrganization(scope, null)).toBe(false);
    expect(scopeCoversRecordOrganization(scope, 'school-b')).toBe(false);
  });

  it('keeps only the roles effective in the school being acted on', () => {
    const rows = [
      { role: 'admin', organization_id: 'school-a' },
      { role: 'teacher', organization_id: 'school-b' },
      { role: 'auditor', organization_id: null },
    ];
    expect(rolesEffectiveInOrganization(rows, 'school-a').sort()).toEqual([
      'admin',
      'auditor',
    ]);
    expect(rolesEffectiveInOrganization(rows, 'school-b').sort()).toEqual([
      'auditor',
      'teacher',
    ]);
    expect(rolesEffectiveInOrganization(rows, null)).toEqual(['auditor']);
  });

  it('keeps capability and school on the same role row', async () => {
    const rows = [
      { role: 'admin', organization_id: 'school-a' },
      { role: 'student', organization_id: 'school-b' },
    ];
    expect(roleRowsAuthorizingCapabilities(rows, ['admin'])).toEqual([rows[0]]);
    await expect(
      resolveActorCapabilityOrganizationScope(prismaWith(rows), 't1', 'u1', [
        'admin',
      ]),
    ).resolves.toEqual({ tenantWide: false, organizationIds: ['school-a'] });
  });

  it('fails closed when no row grants the requested capability', async () => {
    await expect(
      resolveActorCapabilityOrganizationScope(
        prismaWith([{ role: 'student', organization_id: 'school-b' }]),
        't1',
        'u1',
        ['admin'],
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('adds no predicate for a tenant-wide caller and confines a scoped one', () => {
    expect(
      organizationRecordScopeWhere({ tenantWide: true, organizationIds: [] }),
    ).toEqual({});
    expect(
      organizationRecordScopeWhere({
        tenantWide: false,
        organizationIds: ['school-a'],
      }),
    ).toEqual({
      AND: [
        {
          OR: [
            { organization_id: { in: ['school-a'] } },
            { organization_id: null },
          ],
        },
      ],
    });
  });

  it('requiredOrganizationRecordScopeWhere never emits a NULL branch and an empty scope matches nothing', () => {
    expect(
      requiredOrganizationRecordScopeWhere({
        tenantWide: true,
        organizationIds: [],
      }),
    ).toEqual({});
    expect(
      requiredOrganizationRecordScopeWhere({
        tenantWide: false,
        organizationIds: ['school-a'],
      }),
    ).toEqual({ organization_id: { in: ['school-a'] } });
    expect(
      requiredOrganizationRecordScopeWhere({
        tenantWide: false,
        organizationIds: [],
      }),
    ).toEqual({ organization_id: { in: [] } });
    expect(
      requiredOrganizationRecordScopeWhere(
        { tenantWide: false, organizationIds: ['school-a'] },
        'school_id',
      ),
    ).toEqual({ school_id: { in: ['school-a'] } });
  });

  it('assertActorScopedToOrganization resolves then refuses cross-school', async () => {
    const prisma = prismaWith([{ role: 'admin', organization_id: 'school-a' }]);
    await expect(
      assertActorScopedToOrganization(prisma, 't1', 'u1', 'school-a', [
        'admin',
      ]),
    ).resolves.toBeUndefined();
    await expect(
      assertActorScopedToOrganization(prisma, 't1', 'u1', 'school-b', [
        'admin',
      ]),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      resolveActorOrganizationScope(prisma, 't1', 'u1'),
    ).resolves.toEqual({ tenantWide: false, organizationIds: ['school-a'] });
  });
});
