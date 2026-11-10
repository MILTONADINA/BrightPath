import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { createFakeDb } from './fee-invoice-fake-db.spec-helper';
import { FeePolicyInvoiceIssueService } from './fee-policy-invoice-issue.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG_A = '55555555-5555-4555-8555-555555555555';
const ORG_B = '88888888-8888-4888-8888-888888888888';
const YEAR = '22222222-2222-4222-8222-222222222222';
const GRADE_1 = '31313131-3131-4313-8313-313131313131';
const GRADE_2 = '32323232-3232-4323-8323-323232323232';
const SECTION_A = '41414141-4141-4414-8414-414141414141';
const SECTION_B = '42424242-4242-4424-8424-424242424242';
const USER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const FEE_TUITION = '61616161-6161-4616-8616-616161616161';
const FEE_ACTIVITY = '62626262-6262-4626-8626-626262626262';
const V_PUBLISHED = '71717171-7171-4717-8717-717171717171';
const V_REVISED = '72727272-7272-4727-8727-727272727272';
const V_DRAFT = '73737373-7373-4737-8737-737373737373';
const V_OTHER_SCHOOL = '74747474-7474-4747-8747-747474747474';
const V_COHORT_GRADE_2 = '75757575-7575-4757-8757-757575757575';
const S_A1 = '81818181-8181-4818-8818-818181818181';
const S_A2 = '82828282-8282-4828-8828-828282828282';
const S_B1 = '83838383-8383-4838-8838-838383838383';

const schoolA: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [ORG_A],
};

const lines = [
  {
    fee_structure_id: FEE_TUITION,
    name: 'Tuition',
    category: 'tuition',
    amount: '1200.00',
  },
  {
    fee_structure_id: FEE_ACTIVITY,
    name: 'Activities',
    category: 'other',
    amount: '50.10',
  },
];

const version = (overrides: Record<string, unknown>) => ({
  tenant_id: TENANT,
  policy_id: overrides.id,
  revision: 1,
  version_no: 1,
  organization_id: ORG_A,
  academic_year_id: YEAR,
  name: 'Term 1',
  cohort_grade_level_id: null,
  cohort_all_grades: true,
  currency: 'KES',
  due_rule: 'days_after_issue',
  due_offset: 30,
  discount_precedence: ['sibling'],
  fee_structure_ids: [FEE_TUITION, FEE_ACTIVITY],
  lines,
  status: 'published',
  created_by: USER,
  updated_by: USER,
  published_by: USER,
  published_at: new Date('2026-11-01T00:00:00Z'),
  ...overrides,
});

const enrolment = (studentId: string, gradeId: string, sectionId: string) => ({
  tenant_id: TENANT,
  student_id: studentId,
  academic_year_id: YEAR,
  grade_level_id: gradeId,
  class_section_id: sectionId,
  status: 'enrolled',
  deleted_at: null,
});

function seed() {
  return createFakeDb({
    tenants: [{ id: TENANT, timezone: 'UTC' }],
    fee_policy_versions: [
      version({ id: V_PUBLISHED }),
      version({ id: V_REVISED, lines: [] }),
      version({
        id: V_DRAFT,
        status: 'draft',
        published_by: null,
        published_at: null,
        version_no: null,
      }),
      version({ id: V_OTHER_SCHOOL, organization_id: ORG_B }),
      version({
        id: V_COHORT_GRADE_2,
        cohort_all_grades: false,
        cohort_grade_level_id: GRADE_2,
      }),
    ],
    students: [
      { id: S_A1, tenant_id: TENANT, organization_id: ORG_A, deleted_at: null },
      { id: S_A2, tenant_id: TENANT, organization_id: ORG_A, deleted_at: null },
      { id: S_B1, tenant_id: TENANT, organization_id: ORG_B, deleted_at: null },
    ],
    student_enrollments: [
      enrolment(S_A1, GRADE_1, SECTION_A),
      enrolment(S_A2, GRADE_2, SECTION_A),
      enrolment(S_B1, GRADE_1, SECTION_B),
    ],
  });
}

function serviceFor(
  db: ReturnType<typeof createFakeDb>,
): FeePolicyInvoiceIssueService {
  return new FeePolicyInvoiceIssueService(
    db.client as unknown as PrismaService,
  );
}

describe('issuing invoices from a published fee policy version (INV-MONEY-019)', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-10T09:00:00Z'));
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('refuses a draft version and writes no invoice, item or audit row', async () => {
    const db = seed();
    const service = serviceFor(db);

    await expect(
      service.issue(USER, V_DRAFT, { student_id: S_A1 }, schoolA, TENANT),
    ).rejects.toThrow('published fee policy version');

    expect(db.tables.invoices).toHaveLength(0);
    expect(db.tables.invoice_items).toHaveLength(0);
    expect(db.tables.audit_logs).toHaveLength(0);
  });

  it('issues one invoice whose lines pin the version and carry the frozen amounts exactly', async () => {
    const db = seed();
    const service = serviceFor(db);

    const result = await service.issue(
      USER,
      V_PUBLISHED,
      { student_id: S_A1 },
      schoolA,
      TENANT,
    );

    expect(result.issued).toHaveLength(1);
    expect(result.issued[0]).toMatchObject({
      student_id: S_A1,
      total_amount: '1250.10',
      due_date: '2026-12-10',
    });
    const [invoice] = db.tables.invoices;
    expect(invoice).toMatchObject({
      fee_policy_version_id: V_PUBLISHED,
      status: 'pending',
      organization_id: ORG_A,
      issue_date: new Date('2026-11-10T00:00:00.000Z'),
    });
    expect(String(invoice.total_amount)).toBe('1250.1');
    expect(String(invoice.balance)).toBe('1250.1');
    expect(
      db.tables.invoice_items.map((item) => item.fee_policy_version_id),
    ).toEqual([V_PUBLISHED, V_PUBLISHED]);
    expect(db.tables.invoice_items.map((item) => String(item.amount))).toEqual([
      '1200',
      '50.1',
    ]);
    expect(db.tables.audit_logs).toEqual([
      expect.objectContaining({
        action: 'CREATE',
        resource_type: 'Invoice',
        resource_id: invoice.id,
      }),
    ]);
  });

  it('keeps issued invoices unchanged when the policy is revised and republished', async () => {
    const db = seed();
    const service = serviceFor(db);
    await service.issue(
      USER,
      V_PUBLISHED,
      { student_id: S_A1 },
      schoolA,
      TENANT,
    );
    const before = db.tables.invoice_items.map((item) => ({ ...item }));

    // A revision is a new published version. The revised version carries a different fee.
    db.tables.fee_policy_versions.find((row) => row.id === V_REVISED)!.lines = [
      {
        fee_structure_id: FEE_TUITION,
        name: 'Tuition',
        category: 'tuition',
        amount: '999.00',
      },
    ];
    const revised = await service.issue(
      USER,
      V_REVISED,
      { student_id: S_A2 },
      schoolA,
      TENANT,
    );

    expect(revised.issued[0].total_amount).toBe('999.00');
    const original = db.tables.invoices.find(
      (row) => row.fee_policy_version_id === V_PUBLISHED,
    );
    expect(String(original?.total_amount)).toBe('1250.1');
    expect(db.tables.invoice_items.slice(0, 2)).toEqual(before);
  });

  it('issues to a class section and reports students outside the cohort instead of billing them', async () => {
    const db = seed();
    const service = serviceFor(db);

    const result = await service.issue(
      USER,
      V_COHORT_GRADE_2,
      { class_section_id: SECTION_A },
      schoolA,
      TENANT,
    );

    expect(result.issued.map((row) => row.student_id)).toEqual([S_A2]);
    expect(result.skipped).toEqual([
      { student_id: S_A1, reason: 'outside_cohort' },
    ]);
    expect(db.tables.invoices.map((row) => row.student_id)).toEqual([S_A2]);
  });

  it('does not issue a second invoice to the same student from the same version', async () => {
    const db = seed();
    const service = serviceFor(db);
    await service.issue(
      USER,
      V_PUBLISHED,
      { student_id: S_A1 },
      schoolA,
      TENANT,
    );

    await expect(
      service.issue(USER, V_PUBLISHED, { student_id: S_A1 }, schoolA, TENANT),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(db.tables.invoices).toHaveLength(1);
  });

  it('returns 404 for another school\u2019s student and writes nothing', async () => {
    const db = seed();
    const service = serviceFor(db);

    await expect(
      service.issue(USER, V_PUBLISHED, { student_id: S_B1 }, schoolA, TENANT),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(db.tables.invoices).toHaveLength(0);
  });

  it('returns 404 for another school\u2019s version and for a section of another school', async () => {
    const db = seed();
    const service = serviceFor(db);

    await expect(
      service.issue(
        USER,
        V_OTHER_SCHOOL,
        { student_id: S_A1 },
        schoolA,
        TENANT,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    const sectionOfB = await service.issue(
      USER,
      V_PUBLISHED,
      { class_section_id: SECTION_B },
      schoolA,
      TENANT,
    );
    expect(sectionOfB.issued).toHaveLength(0);
    expect(db.tables.invoices).toHaveLength(0);
  });

  it('never bills a student of another school with this school\u2019s fee policy, even for a caller in both schools', async () => {
    const db = seed();
    const service = serviceFor(db);
    const bothSchools: ActorOrganizationScope = {
      tenantWide: false,
      organizationIds: [ORG_A, ORG_B],
    };

    await expect(
      service.issue(
        USER,
        V_PUBLISHED,
        { student_id: S_B1 },
        bothSchools,
        TENANT,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(db.tables.invoices).toHaveLength(0);
    expect(db.tables.invoice_items).toHaveLength(0);
  });

  it('skips the students of another school in a section, with a reason, and bills none of them', async () => {
    const db = seed();
    const service = serviceFor(db);
    const bothSchools: ActorOrganizationScope = {
      tenantWide: false,
      organizationIds: [ORG_A, ORG_B],
    };

    const result = await service.issue(
      USER,
      V_PUBLISHED,
      { class_section_id: SECTION_B },
      bothSchools,
      TENANT,
    );

    expect(result.issued).toHaveLength(0);
    expect(result.skipped).toEqual([
      { student_id: S_B1, reason: 'outside_version_school' },
    ]);
    expect(db.tables.invoices).toHaveLength(0);
  });

  it('maps a serialization abort or unique clash on a concurrent issue to a conflict, not a 500', async () => {
    const db = seed();
    const service = serviceFor(db);
    for (const code of ['P2034', 'P2002']) {
      db.client.$transaction = () =>
        Promise.reject(
          new Prisma.PrismaClientKnownRequestError('concurrent write', {
            code,
            clientVersion: 'test',
          }),
        );

      await expect(
        service.issue(USER, V_PUBLISHED, { student_id: S_A1 }, schoolA, TENANT),
      ).rejects.toBeInstanceOf(ConflictException);
    }
  });
});
