import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertClinicStudentInScope,
  clinicStudentScopeWhere,
  withConsentPolicy,
} from './clinic-visit-organization-scope.helper';

describe('FR-010 clinicStudentScopeWhere', () => {
  it('predicates the visit leaf organization_id on the scoped school set', () => {
    expect(
      clinicStudentScopeWhere({
        tenantWide: false,
        organizationIds: ['school-1', 'school-2'],
      }),
    ).toEqual({ organization_id: { in: ['school-1', 'school-2'] } });
  });

  it('matches nothing for a school scope with no organizations', () => {
    expect(
      clinicStudentScopeWhere({ tenantWide: false, organizationIds: [] }),
    ).toEqual({ organization_id: { in: [] } });
  });

  it('adds no school predicate for tenant-wide scope', () => {
    expect(
      clinicStudentScopeWhere({ tenantWide: true, organizationIds: [] }),
    ).toEqual({});
  });

  it('never resolves a learner id set first (no student read, no materialisation)', () => {
    const where: Prisma.clinic_visitsWhereInput = clinicStudentScopeWhere({
      tenantWide: false,
      organizationIds: ['school-1'],
    });
    expect(where).not.toHaveProperty('student_id');
  });
});

describe('BPA-CLINICAL D3', () => {
  it('BP-CLINICAL-CARE-BOUNDARY-AC-001: Care boundary: a general learner profile and clinic billing request cannot reveal diagnosis/medication reason', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValue({ organization_id: 'school-b' });
    const prisma = { students: { findFirst } } as object as PrismaService;
    // The learner leaf is resolved with a tenant predicate and reads only the
    // school column: no clinical or free-text field is ever selected.
    await expect(
      assertClinicStudentInScope(prisma, 'tenant-1', 'stu-b', {
        tenantWide: false,
        organizationIds: ['school-a'],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 'stu-b', tenant_id: 'tenant-1' },
      select: { organization_id: true },
    });
    await expect(
      assertClinicStudentInScope(prisma, 'tenant-1', 'stu-b', {
        tenantWide: false,
        organizationIds: ['school-b'],
      }),
    ).resolves.toBe('school-b');
    // The consent stamp adds the policy version id and nothing clinical.
    const policy = {
      clinical_consent_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({ id: 'pol-1', version_no: 2 }),
      },
    } as object as PrismaService;
    const stamped = await withConsentPolicy(policy, 'tenant-1', 'school-b', {
      complaint: 'Headache',
    });
    expect(Object.keys(stamped).sort()).toEqual([
      'complaint',
      'consent_policy_version_id',
    ]);
    const where = clinicStudentScopeWhere({
      tenantWide: false,
      organizationIds: ['school-b'],
    });
    for (const key of ['diagnosis', 'treatment', 'prescription', 'notes']) {
      expect(where).not.toHaveProperty(key);
    }
  });
});
