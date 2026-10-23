import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import {
  activityScopeWhere,
  assertOperableActivity,
  resolveSessionScopeWhere,
  sessionScopeWhere,
} from './activities-scope.helper';

describe('activities scope helper', () => {
  const make = (
    roles: Array<{ role: string; organization_id: string | null }>,
  ) => {
    const findFirst = jest.fn();
    return {
      findFirst,
      db: {
        user_roles: { findMany: jest.fn().mockResolvedValue(roles) },
        extra_curricular_activities: { findFirst },
      } as unknown as PrismaService,
    };
  };

  it('scope predicates are empty when tenant-wide and school-bound otherwise', () => {
    const wide = { tenantWide: true, organizationIds: [] };
    const narrow = { tenantWide: false, organizationIds: ['org-A'] };
    expect(activityScopeWhere(wide)).toEqual({});
    expect(sessionScopeWhere(wide)).toEqual({});
    expect(activityScopeWhere(narrow)).toEqual({
      organization_id: { in: ['org-A'] },
    });
    expect(sessionScopeWhere(narrow)).toEqual({
      extra_curricular_activities: { organization_id: { in: ['org-A'] } },
    });
  });

  it('resolveSessionScopeWhere scopes a school teacher to their school', async () => {
    const { db } = make([{ role: 'teacher', organization_id: 'org-A' }]);
    await expect(resolveSessionScopeWhere(db, 't1', 'u1')).resolves.toEqual({
      extra_curricular_activities: { organization_id: { in: ['org-A'] } },
    });
  });

  it('resolveSessionScopeWhere fails closed with no authorizing role row', async () => {
    const { db } = make([{ role: 'student', organization_id: 'org-A' }]);
    await expect(
      resolveSessionScopeWhere(db, 't1', 'u1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('assertOperableActivity looks the activity up by tenant AND school', async () => {
    const { db, findFirst } = make([
      { role: 'teacher', organization_id: 'org-A' },
    ]);
    findFirst.mockResolvedValue({ id: 'a1' });
    await assertOperableActivity(db, 't1', 'u1', 'a1');
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        id: 'a1',
        tenant_id: 't1',
        organization_id: { in: ['org-A'] },
      },
      select: { id: true },
    });
  });

  it('assertOperableActivity 404s a foreign-school activity', async () => {
    const { db, findFirst } = make([
      { role: 'teacher', organization_id: 'org-A' },
    ]);
    findFirst.mockResolvedValue(null);
    await expect(
      assertOperableActivity(db, 't1', 'u1', 'a-B'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
