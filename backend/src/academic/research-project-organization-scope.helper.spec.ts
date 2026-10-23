import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import {
  assertResearchProjectOrganization,
  assertResearchStaffInOrganization,
  assertResearchSupervisorsInOrganization,
  researchProjectScopeWhere,
  resolveResearchProjectTenant,
} from './research-project-organization-scope.helper';

describe('research project scope helpers', () => {
  const staffDb = (found: unknown) => {
    const findFirst = jest.fn().mockResolvedValue(found);
    return {
      findFirst,
      db: { staff: { findFirst } } as unknown as PrismaService,
    };
  };

  it('scope where is empty when tenant-wide and school-bound otherwise', () => {
    expect(
      researchProjectScopeWhere({ tenantWide: true, organizationIds: [] }),
    ).toEqual({});
    expect(
      researchProjectScopeWhere({
        tenantWide: false,
        organizationIds: ['org-A'],
      }),
    ).toEqual({
      student_program_enrollments: {
        programs: { organization_id: { in: ['org-A'] } },
      },
    });
  });

  it('resolves the tenant from the profile and refuses a tenant-less caller', async () => {
    const ok = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
      },
    };
    await expect(resolveResearchProjectTenant(ok as never, 'u1')).resolves.toBe(
      't1',
    );
    const none = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: null }),
      },
    };
    await expect(
      resolveResearchProjectTenant(none as never, 'u1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('staff lookup pins tenant, school and liveness, and 404s a miss', async () => {
    const hit = staffDb({ id: 'st1' });
    await assertResearchStaffInOrganization(hit.db, 't1', 'st1', 'org-A');
    expect(hit.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'st1',
        tenant_id: 't1',
        organization_id: 'org-A',
        deleted_at: null,
      },
      select: { id: true },
    });
    await expect(
      assertResearchStaffInOrganization(staffDb(null).db, 't1', 'st1', 'org-A'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('validates only the supervisor ids that were supplied', async () => {
    const { db, findFirst } = staffDb({ id: 'x' });
    await assertResearchSupervisorsInOrganization(db, 't1', 'org-A', [
      undefined,
      null,
      'st2',
    ]);
    expect(findFirst).toHaveBeenCalledTimes(1);
  });

  it('refuses a school outside the caller scope', () => {
    expect(() =>
      assertResearchProjectOrganization(
        { tenantWide: false, organizationIds: ['org-A'] },
        'org-B',
      ),
    ).toThrow(ForbiddenException);
    expect(() =>
      assertResearchProjectOrganization(
        { tenantWide: false, organizationIds: ['org-A'] },
        'org-A',
      ),
    ).not.toThrow();
  });
});
