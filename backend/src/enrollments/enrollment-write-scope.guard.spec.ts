import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { asPrisma, matches, type Row } from '../common/testing/in-memory-where';
import { EnrollmentWriteScopeGuard } from './enrollment-write-scope.guard';

/**
 * INV-TENANCY-013 for enrollment writes. The fake evaluates the WHERE the guard
 * sends, so dropping the tenant, school or id predicate lets a foreign row in.
 */
const counts: jest.Mock[] = [];
const table = (rows: Row[]) => {
  const count = jest.fn(
    async ({ where }: { where: Row }) =>
      rows.filter((row) => matches(row, where)).length,
  );
  counts.push(count);
  return { count };
};

const id = (n: number) => `00000000-0000-4000-8000-0000000000${n}`;
const A = 'tenant-a';
const [
  ENR_S1,
  ENR_S2,
  ENR_B,
  STU_S1,
  STU_S2,
  STU_B,
  SEC_S1,
  SEC_S2,
  SEC_NONE,
  ENR_DEL,
  ENR_STU_DEL,
  STU_DEL,
] = [11, 12, 13, 21, 22, 23, 31, 32, 33, 14, 15, 24].map(id);

const prisma = asPrisma({
  student_enrollments: table([
    {
      id: ENR_S1,
      tenant_id: A,
      students: { tenant_id: A, organization_id: 'school-1' },
    },
    {
      id: ENR_S2,
      tenant_id: A,
      students: { tenant_id: A, organization_id: 'school-2' },
    },
    {
      id: ENR_B,
      tenant_id: 'tenant-b',
      students: { tenant_id: 'tenant-b', organization_id: 'school-b' },
    },
    // Soft-deleted enrollment / enrollment of a soft-deleted student, school 1.
    {
      id: ENR_DEL,
      tenant_id: A,
      deleted_at: new Date(),
      students: { tenant_id: A, organization_id: 'school-1' },
    },
    {
      id: ENR_STU_DEL,
      tenant_id: A,
      students: {
        tenant_id: A,
        organization_id: 'school-1',
        deleted_at: new Date(),
      },
    },
  ]),
  students: table([
    { id: STU_S1, tenant_id: A, organization_id: 'school-1' },
    { id: STU_S2, tenant_id: A, organization_id: 'school-2' },
    { id: STU_B, tenant_id: 'tenant-b', organization_id: 'school-b' },
    {
      id: STU_DEL,
      tenant_id: A,
      organization_id: 'school-1',
      deleted_at: new Date(),
    },
  ]),
  class_sections: table([
    {
      id: SEC_S1,
      tenant_id: A,
      classes: { tenant_id: A, organization_id: 'school-1' },
    },
    {
      id: SEC_S2,
      tenant_id: A,
      classes: { tenant_id: A, organization_id: 'school-2' },
    },
    { id: SEC_NONE, tenant_id: A, classes: null },
  ]),
});

const school1 = { tenantWide: false, organizationIds: ['school-1'] };
const tenantWide = { tenantWide: true, organizationIds: [] };

const run = (
  scope: object | undefined,
  req: { params?: object; body?: object; user?: object } = {},
) =>
  new EnrollmentWriteScopeGuard(prisma).canActivate({
    switchToHttp: () => ({
      getRequest: () => ({
        user: { sub: 'u', tenant_id: A },
        organizationScope: scope,
        ...req,
      }),
    }),
  } as never);

describe('EnrollmentWriteScopeGuard', () => {
  it('admits ids of the caller school', async () => {
    await expect(
      run(school1, {
        params: { id: ENR_S1 },
        body: {
          student_id: STU_S1,
          class_section_id: SEC_S1,
          enrollmentIds: [ENR_S1],
        },
      }),
    ).resolves.toBe(true);
  });

  it('admits a body with no ids (DTO validation owns the 400)', async () => {
    await expect(run(school1, { body: { reason: 'x' } })).resolves.toBe(true);
    await expect(
      run(school1, { params: { id: 'not-a-uuid' }, body: {} }),
    ).resolves.toBe(true);
  });

  it.each([
    ['sibling-school enrollment (:id)', { params: { id: ENR_S2 } }],
    ['foreign-tenant enrollment (:id)', { params: { id: ENR_B } }],
    [
      'sibling-school enrollment in enrollmentIds',
      { body: { enrollmentIds: [ENR_S1, ENR_S2] } },
    ],
    ['sibling-school student_id', { body: { student_id: STU_S2 } }],
    [
      'sibling-school studentIds entry',
      { body: { studentIds: [STU_S1, STU_S2] } },
    ],
    ['foreign-tenant student', { body: { studentIds: [STU_B] } }],
    ['sibling-school class_section_id', { body: { class_section_id: SEC_S2 } }],
    ['sibling-school classSectionId', { body: { classSectionId: SEC_S2 } }],
    [
      'sibling-school newClassSectionId (transfer)',
      { body: { newClassSectionId: SEC_S2 } },
    ],
    [
      'sibling-school fromClassSectionId (promote)',
      { body: { fromClassSectionId: SEC_S2 } },
    ],
    [
      'sibling-school toClassSectionId (promote)',
      { body: { toClassSectionId: SEC_S2 } },
    ],
    [
      'sibling-school student in a bulk item',
      { body: { enrollments: [{ student_id: STU_S2 }] } },
    ],
    [
      'sibling-school section in a bulk item',
      { body: { enrollments: [{ class_section_id: SEC_S2 }] } },
    ],
    [
      'section with no class (belongs to no school)',
      { body: { classSectionId: SEC_NONE } },
    ],
    [
      'no scope on the request (fail closed)',
      { body: { student_id: STU_S1 }, scope: undefined },
    ],
  ])('404s a %s', async (_name, req) => {
    const scope = 'scope' in req ? req.scope : school1;
    await expect(run(scope, req)).rejects.toThrow(NotFoundException);
  });

  it.each([
    ['a soft-deleted enrollment', { params: { id: ENR_DEL } }],
    [
      'an enrollment of a soft-deleted student',
      { params: { id: ENR_STU_DEL } },
    ],
    ['a soft-deleted student', { body: { student_id: STU_DEL } }],
  ])('404s %s', async (_name, req) => {
    await expect(run(school1, req)).rejects.toThrow(NotFoundException);
    await expect(run(tenantWide, req)).rejects.toThrow(NotFoundException);
  });

  it('404s an id that does not exist exactly like a sibling-school id', async () => {
    await expect(
      run(school1, { body: { enrollmentIds: [id(99)] } }),
    ).rejects.toThrow(NotFoundException);
  });

  it('lets a tenant-wide caller reach every school and a class-less section', async () => {
    await expect(
      run(tenantWide, {
        params: { id: ENR_S2 },
        body: { studentIds: [STU_S1, STU_S2], classSectionId: SEC_NONE },
      }),
    ).resolves.toBe(true);
  });

  it('still refuses a foreign tenant for a tenant-wide caller', async () => {
    await expect(
      run(tenantWide, { body: { studentIds: [STU_B] } }),
    ).rejects.toThrow(NotFoundException);
  });

  it.each(['enrollments', 'studentIds', 'enrollmentIds'])(
    '400s an oversized %s list before any count query runs',
    async (key) => {
      counts.forEach((count) => count.mockClear());
      const oversized = Array.from({ length: 101 }, (_, n) =>
        key === 'enrollments' ? { student_id: STU_S1 } : id(n % 90),
      );
      await expect(
        run(school1, { body: { [key]: oversized } }),
      ).rejects.toThrow(BadRequestException);
      counts.forEach((count) => expect(count).not.toHaveBeenCalled());
    },
  );

  it.each([
    'student_id',
    'class_section_id',
    'classSectionId',
    'newClassSectionId',
    'fromClassSectionId',
    'toClassSectionId',
  ])(
    'never lets a list under the scalar key %s reach a count query',
    async (key) => {
      counts.forEach((count) => count.mockClear());
      const list = Array.from({ length: 500 }, (_, n) => id(n % 90));
      await run(school1, { body: { [key]: list } });
      expect(counts.length).toBeGreaterThan(0);
      counts.forEach((count) => expect(count).not.toHaveBeenCalled());
    },
  );

  it.each(['student_id', 'class_section_id'])(
    'never lets a list under the per-item key %s reach a count query',
    async (key) => {
      counts.forEach((count) => count.mockClear());
      const list = Array.from({ length: 500 }, (_, n) => id(n % 90));
      await run(school1, { body: { enrollments: [{ [key]: list }] } });
      expect(counts.length).toBeGreaterThan(0);
      counts.forEach((count) => expect(count).not.toHaveBeenCalled());
    },
  );

  it('admits a list of exactly 100 ids', async () => {
    await expect(
      run(school1, {
        body: { studentIds: Array.from({ length: 100 }, () => STU_S1) },
      }),
    ).resolves.toBe(true);
  });

  it('refuses a caller with no tenant before any query', async () => {
    await expect(
      new EnrollmentWriteScopeGuard(prisma).canActivate({
        switchToHttp: () => ({ getRequest: () => ({ user: { sub: 'u' } }) }),
      } as never),
    ).rejects.toThrow(ForbiddenException);
  });
});
