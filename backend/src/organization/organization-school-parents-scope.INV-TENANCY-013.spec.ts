import { NotFoundException } from '@nestjs/common';
import { renderRefusal } from '../common/testing/inv-tenancy-013-refusal.spec-helper';
import { OrganizationDetailService } from './organization-detail.service';

/**
 * INV-TENANCY-013 — GET /organization/schools/:schoolId/parents refuses a
 * school id the caller has no scope over the SAME way whether or not it
 * exists: one 404 `School not found`, the module's not-found shape. A caller
 * with no role for the route is refused 403 by RolesGuard before the service.
 *
 * Found by an authenticated read-only test on local staging: a school-A
 * teacher got 403 for sibling school B but 200 (empty array) for another
 * tenant's school id and for a random id, so the answer told an existing
 * sibling school apart from a missing one. The double resolves `schools` only
 * through the predicates the query carries and serves guardians for any
 * school, so a missing tenant predicate would RETURN another tenant's
 * guardians.
 */
const TENANT_A = 'tenant-a';
const SCHOOLS = [
  { id: 'school-a', tenant_id: TENANT_A, organization_id: 'org-a' },
  { id: 'school-b', tenant_id: TENANT_A, organization_id: 'org-b' },
  { id: 'school-x', tenant_id: 'tenant-x', organization_id: 'org-x' },
];
const SCOPE_A = { tenantWide: false, organizationIds: ['org-a'] };
const REFUSAL = 'School not found';

function buildPrisma() {
  return {
    profiles: { findUnique: jest.fn() },
    schools: {
      findFirst: jest.fn(
        ({ where }: { where: { id: string; tenant_id?: string } }) => {
          const row = SCHOOLS.find(
            (school) =>
              school.id === where.id &&
              (where.tenant_id === undefined ||
                school.tenant_id === where.tenant_id),
          );
          return Promise.resolve(
            row ? { organization_id: row.organization_id } : null,
          );
        },
      ),
    },
    guardians: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'guardian-foreign',
          user_id: null,
          first_name: 'Foreign',
          last_name: 'Guardian',
          email: null,
          phone_primary: '0700',
          student_guardians: [{ relationship: 'mother' }],
        },
      ]),
    },
  };
}

describe('INV-TENANCY-013 school parents by school id', () => {
  it.each(['school-b', 'school-x', 'school-missing'])(
    'refuses a school-A teacher the parents of %s with one 404 and reads no guardian',
    async (schoolId) => {
      const prisma = buildPrisma();
      const service = new OrganizationDetailService(prisma as never);

      const refusal = service.getSchoolParents(
        'teacher-a',
        schoolId,
        TENANT_A,
        SCOPE_A,
      );

      await expect(refusal).rejects.toBeInstanceOf(NotFoundException);
      await expect(refusal).rejects.toThrow(REFUSAL);
      expect(prisma.guardians.findMany).not.toHaveBeenCalled();
    },
  );

  it('refuses a tenant-wide caller a school id outside its tenant the same way', async () => {
    const prisma = buildPrisma();
    const service = new OrganizationDetailService(prisma as never);

    await expect(
      service.getSchoolParents('admin-a', 'school-x', TENANT_A, {
        tenantWide: true,
        organizationIds: [],
      }),
    ).rejects.toThrow(REFUSAL);
    expect(prisma.guardians.findMany).not.toHaveBeenCalled();
  });

  it('serves the own school with tenant and school in the guardian query (positive control)', async () => {
    const prisma = buildPrisma();
    const service = new OrganizationDetailService(prisma as never);

    const parents = await service.getSchoolParents(
      'teacher-a',
      'school-a',
      TENANT_A,
      SCOPE_A,
    );

    expect(parents.map((parent) => parent.id)).toEqual(['guardian-foreign']);
    expect(prisma.schools.findFirst).toHaveBeenCalledWith({
      where: { id: 'school-a', tenant_id: TENANT_A },
      select: { organization_id: true },
    });
    expect(prisma.guardians.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: TENANT_A,
      student_guardians: {
        some: {
          tenant_id: TENANT_A,
          students: {
            tenant_id: TENANT_A,
            organization_id: 'org-a',
            deleted_at: null,
          },
        },
      },
    });
  });
});

describe('INV-TENANCY-013 school parents — verifier controls', () => {
  it('serves a tenant-wide caller a sibling school of its own tenant', async () => {
    const prisma = buildPrisma();
    const service = new OrganizationDetailService(prisma as never);

    const parents = await service.getSchoolParents(
      'admin-a',
      'school-b',
      TENANT_A,
      { tenantWide: true, organizationIds: [] },
    );

    expect(parents.map((parent) => parent.id)).toEqual(['guardian-foreign']);
    expect(
      prisma.guardians.findMany.mock.calls[0][0].where.student_guardians.some
        .students,
    ).toEqual({
      tenant_id: TENANT_A,
      organization_id: 'org-b',
      deleted_at: null,
    });
  });

  it('refuses a tenant-wide caller a missing school id the same way', async () => {
    const prisma = buildPrisma();
    const service = new OrganizationDetailService(prisma as never);

    await expect(
      service.getSchoolParents('admin-a', 'school-missing', TENANT_A, {
        tenantWide: true,
        organizationIds: [],
      }),
    ).rejects.toThrow(REFUSAL);
  });
});

describe('INV-TENANCY-013 school parents — refusal shape', () => {
  it('answers sibling-school, other-tenant and missing school ids with byte-identical 404s', async () => {
    const refusals = await Promise.all(
      ['school-b', 'school-x', 'school-missing'].map((schoolId) =>
        renderRefusal(
          new OrganizationDetailService(
            buildPrisma() as never,
          ).getSchoolParents('teacher-a', schoolId, TENANT_A, SCOPE_A),
        ),
      ),
    );

    expect(refusals[0].status).toBe(404);
    expect(refusals[0].raw).toContain(REFUSAL);
    expect(refusals[1]).toEqual(refusals[0]);
    expect(refusals[2]).toEqual(refusals[0]);
  });
});
