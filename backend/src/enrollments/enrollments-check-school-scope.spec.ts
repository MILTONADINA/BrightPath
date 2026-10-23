import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { matches, type Row } from '../common/testing/in-memory-where';
import { EnrollmentsQueryService } from './enrollments-query.service';
import { EnrollmentsService } from './enrollments.service';
import { EnrollmentsListsService } from './enrollments-lists.service';
import { EnrollmentsMutationsService } from './enrollments-mutations.service';
import { EnrollmentsBulkService } from './enrollments-bulk.service';
import { EnrollmentsPromotionsService } from './enrollments-promotions.service';

/**
 * INV-TENANCY-013 - GET /enrollments/check?studentId= names its student in the
 * query string. The student's school is part of the findFirst WHERE, so a
 * sibling-school or foreign-tenant row is neither returned nor probed.
 */
const A = 'tenant-a';
const S1 = 'school-1';
const S2 = 'school-2';

const enrollment = (id: string, tenant: string, organization_id: string) => ({
  id,
  tenant_id: tenant,
  student_id: `stu-${id}`,
  class_section_id: 'sec-1',
  academic_year_id: 'year-1',
  status: 'enrolled',
  deleted_at: null,
  students: { tenant_id: tenant, organization_id },
});
const rows: Row[] = [
  // Legacy un-backfilled row: the same state as 'enrolled', spelled 'active'.
  {
    ...enrollment('legacy', A, S1),
    status: 'active',
    student_id: 'stu-legacy',
  },
  { ...enrollment('gone', A, S1), status: 'withdrawn', student_id: 'stu-gone' },
  enrollment('own', A, S1),
  enrollment('sibling', A, S2),
  enrollment('foreign', 'tenant-b', 'school-b'),
];

const school1 = { tenantWide: false, organizationIds: [S1] };
const wide = { tenantWide: true, organizationIds: [] };
const none = { tenantWide: false, organizationIds: [] };

describe('GET /enrollments/check is school-scoped (INV-TENANCY-013)', () => {
  let query: EnrollmentsQueryService;
  let service: EnrollmentsService;
  let findFirst: jest.Mock;

  beforeEach(async () => {
    findFirst = jest.fn(
      async ({ where }: { where: Row }) =>
        rows.find((row) => matches(row, where)) ?? null,
    );
    const module = await Test.createTestingModule({
      providers: [
        EnrollmentsQueryService,
        EnrollmentsService,
        {
          provide: PrismaService,
          useValue: { student_enrollments: { findFirst } },
        },
        { provide: EnrollmentsListsService, useValue: {} },
        { provide: EnrollmentsMutationsService, useValue: {} },
        { provide: EnrollmentsBulkService, useValue: {} },
        { provide: EnrollmentsPromotionsService, useValue: {} },
      ],
    }).compile();
    query = module.get(EnrollmentsQueryService);
    service = module.get(EnrollmentsService);
  });

  const check = (studentId: string, scope = school1, tenant = A) =>
    service.checkExisting(tenant, scope, studentId, 'sec-1', 'year-1');

  it('returns the enrollment of a student in the caller school', async () => {
    await expect(check('stu-own')).resolves.toMatchObject({ id: 'own' });
  });

  it('returns null for a sibling-school student (no row, no probe)', async () => {
    await expect(check('stu-sibling')).resolves.toBeNull();
  });

  it('returns null for another tenant student', async () => {
    await expect(check('stu-foreign')).resolves.toBeNull();
  });

  it('a tenant-wide principal sees every school of its own tenant only', async () => {
    await expect(check('stu-sibling', wide)).resolves.toMatchObject({
      id: 'sibling',
    });
    await expect(check('stu-foreign', wide)).resolves.toBeNull();
  });

  it('fails closed with an empty school scope', async () => {
    await expect(check('stu-own', none)).resolves.toBeNull();
  });

  it('puts the school predicate in the query itself', async () => {
    await check('stu-own');
    expect(findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: A,
      student_id: 'stu-own',
      students: { is: { tenant_id: A, organization_id: { in: [S1] } } },
    });
  });

  it('transfer / create-race callers keep the tenant-only lookup', async () => {
    await expect(
      query.checkExisting(A, 'stu-sibling', 'sec-1', 'year-1'),
    ).resolves.toMatchObject({ id: 'sibling' });
    expect(findFirst.mock.calls[0][0].where).not.toHaveProperty('students');
  });

  describe('legacy `active` rows (finding 13)', () => {
    it('the default status finds a legacy `active` enrollment', async () => {
      await expect(check('stu-legacy')).resolves.toMatchObject({
        id: 'legacy',
      });
    });

    it.each(['enrolled', 'active'])(
      'an explicit status=%s finds the legacy row too',
      async (status) => {
        await expect(
          service.checkExisting(
            A,
            school1,
            'stu-legacy',
            'sec-1',
            'year-1',
            status,
          ),
        ).resolves.toMatchObject({ id: 'legacy' });
      },
    );

    it('a withdrawn enrollment is not "currently enrolled"', async () => {
      await expect(check('stu-gone')).resolves.toBeNull();
      await expect(
        service.checkExisting(
          A,
          school1,
          'stu-gone',
          'sec-1',
          'year-1',
          'withdrawn',
        ),
      ).resolves.toMatchObject({ id: 'gone' });
    });
  });
});
