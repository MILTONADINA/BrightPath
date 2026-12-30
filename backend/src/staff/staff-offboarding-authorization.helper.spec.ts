import { ForbiddenException } from '@nestjs/common';
import {
  authorizeStaffExit,
  fencedGrantWhere,
} from './staff-offboarding-authorization.helper';

function tx(
  actor: Array<{ role: string; organization_id: string | null }>,
  target: typeof actor,
) {
  return {
    user_roles: {
      findMany: jest.fn().mockResolvedValue(actor),
      groupBy: jest.fn().mockResolvedValue(target),
    },
  } as any;
}

describe('authorizeStaffExit (INV-TENANCY-002)', () => {
  it('tenant-wide admin keeps the tenant-wide scope and checks every target grant', async () => {
    const db = tx(
      [{ role: 'admin', organization_id: null }],
      [{ role: 'teacher', organization_id: 'org-1' }],
    );
    const scope = await authorizeStaffExit(db, 't1', 'actor', 'target', {
      id: 's1',
    });
    expect(scope).toEqual({ tenantWide: true, organizationIds: [] });
    expect(db.user_roles.findMany.mock.calls[0][0].where).toEqual({
      user_id: 'actor',
      tenant_id: 't1',
    });
    expect(db.user_roles.groupBy.mock.calls[0][0].where).toEqual({
      user_id: 'target',
      tenant_id: 't1',
    });
  });

  it('tenant-wide actor cannot exit someone holding a higher role', async () => {
    const db = tx(
      [{ role: 'teacher', organization_id: null }],
      [{ role: 'admin', organization_id: null }],
    );
    await expect(
      authorizeStaffExit(db, 't1', 'a', 'b', { id: 's1' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('skips the target lookup when the staff row has no login user', async () => {
    const db = tx([{ role: 'admin', organization_id: 'org-1' }], []);
    const scope = await authorizeStaffExit(db, 't1', 'a', null, {
      id: 's1',
      organization_id: 'org-1',
    });
    expect(db.user_roles.groupBy).not.toHaveBeenCalled();
    expect(scope).toEqual({ tenantWide: false, organizationIds: ['org-1'] });
  });

  it('school-scoped actor is refused when the staff school is unknown', async () => {
    const db = tx([{ role: 'admin', organization_id: 'org-1' }], []);
    await expect(
      authorizeStaffExit(db, 't1', 'a', 'b', { id: 's1' }),
    ).rejects.toThrow('Cannot determine which school');
  });

  it('school-scoped actor is refused for a staff member of another school', async () => {
    const db = tx([{ role: 'admin', organization_id: 'org-1' }], []);
    await expect(
      authorizeStaffExit(db, 't1', 'a', 'b', {
        id: 's1',
        organization_id: 'org-2',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('measures only in-scope school grants against the actor ceiling', async () => {
    const db = tx(
      [{ role: 'admin', organization_id: 'org-1' }],
      [
        { role: 'admin', organization_id: null },
        { role: 'admin', organization_id: 'org-9' },
        { role: 'teacher', organization_id: 'org-1' },
      ],
    );
    await expect(
      authorizeStaffExit(db, 't1', 'a', 'b', {
        id: 's1',
        organization_id: 'org-1',
      }),
    ).resolves.toEqual({ tenantWide: false, organizationIds: ['org-1'] });
  });

  it('refuses an in-scope grant above the actor role in that school', async () => {
    const db = tx(
      [{ role: 'teacher', organization_id: 'org-1' }],
      [{ role: 'admin', organization_id: 'org-1' }],
    );
    await expect(
      authorizeStaffExit(db, 't1', 'a', 'b', {
        id: 's1',
        organization_id: 'org-1',
      }),
    ).rejects.toThrow(ForbiddenException);
  });
});

describe('fencedGrantWhere', () => {
  it('tenant-wide fences every grant in the tenant', () => {
    expect(
      fencedGrantWhere('t1', 'u', { tenantWide: true, organizationIds: [] }),
    ).toEqual({
      user_id: 'u',
      tenant_id: 't1',
    });
  });
  it('school scope restricts the fence to the actor schools', () => {
    expect(
      fencedGrantWhere('t1', 'u', {
        tenantWide: false,
        organizationIds: ['o1'],
      }),
    ).toEqual({
      user_id: 'u',
      tenant_id: 't1',
      organization_id: { in: ['o1'] },
    });
  });
});
