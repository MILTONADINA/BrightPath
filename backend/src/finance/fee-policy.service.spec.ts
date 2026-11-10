import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { FeePolicyService } from './fee-policy.service';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '99999999-9999-4999-8999-999999999999';
const ACADEMIC_YEAR_ID = '22222222-2222-4222-8222-222222222222';
const GRADE_LEVEL_ID = '33333333-3333-4333-8333-333333333333';
const FEE_ID = '66666666-6666-4666-8666-666666666666';
const DRAFT_ID = '77777777-7777-4777-8777-777777777777';
const ORG_A = '55555555-5555-4555-8555-555555555555';
const ORG_B = '88888888-8888-4888-8888-888888888888';
const GRADE_OTHER_SCHOOL = '44444444-4444-4444-8444-444444444444';
const GRADE_TENANT_WIDE = '45454545-4545-4545-8545-454545454545';
const USER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

/** Grade levels in two schools and one tenant-wide level, to exercise the school predicate. */
const gradeRows = [
  { id: GRADE_LEVEL_ID, tenant_id: TENANT, organization_id: ORG_A },
  { id: GRADE_OTHER_SCHOOL, tenant_id: TENANT, organization_id: ORG_B },
  { id: GRADE_TENANT_WIDE, tenant_id: TENANT, organization_id: null },
];

/** Evaluates the subset of Prisma `where` used by this module against plain rows. */
const rowMatches = (row: Record<string, unknown>, where: object): boolean =>
  Object.entries(where).every(([key, expected]) => {
    if (key === 'OR') {
      return (expected as object[]).some((branch) => rowMatches(row, branch));
    }
    if (expected !== null && typeof expected === 'object' && 'in' in expected) {
      return (expected as { in: unknown[] }).in.includes(row[key]);
    }
    return row[key] === expected;
  });

const tenantWide: ActorOrganizationScope = {
  tenantWide: true,
  organizationIds: [],
};
const schoolA: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [ORG_A],
};

const draftRow = (overrides: Record<string, unknown> = {}) => ({
  id: DRAFT_ID,
  tenant_id: TENANT,
  policy_id: DRAFT_ID,
  status: 'draft',
  revision: 2,
  organization_id: null,
  academic_year_id: ACADEMIC_YEAR_ID,
  name: 'Term 1 policy',
  cohort_grade_level_id: null,
  cohort_all_grades: false,
  currency: null,
  due_rule: null,
  due_offset: null,
  discount_precedence: [],
  fee_structure_ids: [],
  created_by: USER,
  updated_by: USER,
  ...overrides,
});

describe('FeePolicyService (BP-FEE-POLICY-DRAFT-001)', () => {
  let service: FeePolicyService;
  const prisma = {
    $transaction: jest.fn(),
    academic_years: { findFirst: jest.fn() },
    grade_levels: { findFirst: jest.fn() },
    organizations: { findFirst: jest.fn() },
    fee_structures: { findMany: jest.fn() },
    fee_policy_versions: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    audit_logs: { create: jest.fn() },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.academic_years.findFirst.mockResolvedValue({ id: ACADEMIC_YEAR_ID });
    prisma.grade_levels.findFirst.mockImplementation(
      async ({ where }) =>
        gradeRows.find((row) => rowMatches(row, where)) ?? null,
    );
    prisma.organizations.findFirst.mockResolvedValue({ id: ORG_A });
    prisma.fee_structures.findMany.mockResolvedValue([
      {
        id: FEE_ID,
        name: 'Tuition',
        category: 'tuition',
        amount: { toFixed: () => '5000.00' },
      },
    ]);
    prisma.fee_policy_versions.create.mockImplementation(async ({ data }) => ({
      ...data,
    }));
    prisma.$transaction.mockImplementation(async (ops) =>
      typeof ops === 'function' ? ops(prisma) : Promise.all(ops),
    );
    const moduleRef = await Test.createTestingModule({
      providers: [
        FeePolicyService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = moduleRef.get(FeePolicyService);
  });

  const createDto = (overrides: Record<string, unknown> = {}) => ({
    name: 'Term 1 policy',
    academic_year_id: ACADEMIC_YEAR_ID,
    ...overrides,
  });

  describe('create', () => {
    it('creates an editable draft owned by the caller, tenant-scoped, at revision 1', async () => {
      await service.create(USER, createDto(), tenantWide, TENANT);

      expect(prisma.fee_policy_versions.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: TENANT,
          status: 'draft',
          revision: 1,
          organization_id: null,
          created_by: USER,
          updated_by: USER,
        }),
      });
    });

    it('accepts an incomplete draft (ambiguity is only rejected at publish)', async () => {
      await expect(
        service.create(USER, createDto(), tenantWide, TENANT),
      ).resolves.toBeDefined();
    });

    it('writes one attributed CREATE audit row for the draft in the same transaction', async () => {
      await service.create(USER, createDto(), tenantWide, TENANT);

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
      expect(prisma.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: TENANT,
          user_id: USER,
          action: 'CREATE',
          resource_type: 'FeePolicyVersion',
          status: 'success',
          changes: expect.objectContaining({
            action: 'create-fee-policy-draft',
            revision: 1,
            status: 'draft',
          }),
        }),
      });
    });

    it('fails the create when the audit row cannot be written (no unaudited draft)', async () => {
      prisma.audit_logs.create.mockRejectedValueOnce(new Error('audit down'));
      await expect(
        service.create(USER, createDto(), tenantWide, TENANT),
      ).rejects.toThrow('audit down');
    });

    it('denies a school-scoped caller creating a policy for another school (cross-school)', async () => {
      await expect(
        service.create(
          USER,
          createDto({ organization_id: ORG_B }),
          schoolA,
          TENANT,
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.fee_policy_versions.create).not.toHaveBeenCalled();
    });

    it('refuses an academic year that belongs to another tenant (cross-tenant)', async () => {
      prisma.academic_years.findFirst.mockResolvedValue(null);
      await expect(
        service.create(USER, createDto(), tenantWide, OTHER_TENANT),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.academic_years.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: ACADEMIC_YEAR_ID,
            tenant_id: OTHER_TENANT,
          }),
        }),
      );
      expect(prisma.fee_policy_versions.create).not.toHaveBeenCalled();
    });

    it('refuses fee structures outside the policy scope (cross-school fee)', async () => {
      prisma.fee_structures.findMany.mockResolvedValue([]);
      await expect(
        service.create(
          USER,
          createDto({ fee_structure_ids: [FEE_ID] }),
          tenantWide,
          TENANT,
        ),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.fee_structures.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: TENANT,
            academic_year_id: ACADEMIC_YEAR_ID,
          }),
        }),
      );
      expect(prisma.fee_policy_versions.create).not.toHaveBeenCalled();
    });

    it('rejects a cohort that sets both grade level and all-grades before writing', async () => {
      await expect(
        service.create(
          USER,
          createDto({
            cohort_grade_level_id: GRADE_LEVEL_ID,
            cohort_all_grades: true,
          }),
          tenantWide,
          TENANT,
        ),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.fee_policy_versions.create).not.toHaveBeenCalled();
    });

    it('refuses a grade level of another school in the same tenant (cross-school cohort)', async () => {
      await expect(
        service.create(
          USER,
          createDto({ cohort_grade_level_id: GRADE_OTHER_SCHOOL }),
          schoolA,
          TENANT,
        ),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.fee_policy_versions.create).not.toHaveBeenCalled();
    });

    it('lets a school-scoped caller cohort its own school or a tenant-wide grade level', async () => {
      await expect(
        service.create(
          USER,
          createDto({ cohort_grade_level_id: GRADE_LEVEL_ID }),
          schoolA,
          TENANT,
        ),
      ).resolves.toBeDefined();
      await expect(
        service.create(
          USER,
          createDto({ cohort_grade_level_id: GRADE_TENANT_WIDE }),
          schoolA,
          TENANT,
        ),
      ).resolves.toBeDefined();
    });

    it('keeps tenant-wide actors tenant-only: any grade level of the tenant is accepted', async () => {
      await expect(
        service.create(
          USER,
          createDto({ cohort_grade_level_id: GRADE_OTHER_SCHOOL }),
          tenantWide,
          TENANT,
        ),
      ).resolves.toBeDefined();
    });
  });

  describe('update', () => {
    it('edits only the draft, guarded by the revision and draft status, and bumps the revision', async () => {
      prisma.fee_policy_versions.findFirst.mockResolvedValueOnce(draftRow());
      prisma.fee_policy_versions.updateMany.mockResolvedValue({ count: 1 });
      prisma.fee_policy_versions.findFirst.mockResolvedValueOnce(
        draftRow({ revision: 3 }),
      );

      await service.update(
        USER,
        DRAFT_ID,
        { expected_revision: 2, currency: 'KES' },
        tenantWide,
        TENANT,
      );

      expect(prisma.fee_policy_versions.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          id: DRAFT_ID,
          tenant_id: TENANT,
          status: 'draft',
          revision: 2,
        }),
        data: expect.objectContaining({
          currency: 'KES',
          revision: { increment: 1 },
          updated_by: USER,
        }),
      });
    });

    it('writes an UPDATE audit row that names the changed fields but no amounts', async () => {
      prisma.fee_policy_versions.findFirst.mockResolvedValueOnce(draftRow());
      prisma.fee_policy_versions.updateMany.mockResolvedValue({ count: 1 });
      prisma.fee_policy_versions.findFirst.mockResolvedValueOnce(
        draftRow({ revision: 3 }),
      );

      await service.update(
        USER,
        DRAFT_ID,
        { expected_revision: 2, currency: 'KES' },
        tenantWide,
        TENANT,
      );

      expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
      expect(prisma.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: TENANT,
          user_id: USER,
          action: 'UPDATE',
          resource_id: DRAFT_ID,
          changes: {
            action: 'update-fee-policy-draft',
            policy_id: DRAFT_ID,
            revision: 3,
            status: 'draft',
            fields: ['currency'],
          },
        }),
      });
    });

    it('writes no audit row when the revision guard rejects the edit', async () => {
      prisma.fee_policy_versions.findFirst.mockResolvedValueOnce(draftRow());
      prisma.fee_policy_versions.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.update(
          USER,
          DRAFT_ID,
          { expected_revision: 2, currency: 'KES' },
          tenantWide,
          TENANT,
        ),
      ).rejects.toThrow(ConflictException);
      expect(prisma.audit_logs.create).not.toHaveBeenCalled();
    });

    it('cannot change a published version: the draft read matches status draft only', async () => {
      prisma.fee_policy_versions.findFirst.mockResolvedValue(null);
      await expect(
        service.update(
          USER,
          DRAFT_ID,
          { expected_revision: 1, name: 'x' },
          tenantWide,
          TENANT,
        ),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.fee_policy_versions.updateMany).not.toHaveBeenCalled();
    });

    it('denies an edit from another tenant (cross-tenant)', async () => {
      prisma.fee_policy_versions.findFirst.mockResolvedValue(null);
      await expect(
        service.update(
          USER,
          DRAFT_ID,
          { expected_revision: 2, name: 'x' },
          tenantWide,
          OTHER_TENANT,
        ),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.fee_policy_versions.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: DRAFT_ID,
            tenant_id: OTHER_TENANT,
          }),
        }),
      );
    });

    it('denies a school-scoped caller editing a draft of another school (cross-school)', async () => {
      prisma.fee_policy_versions.findFirst.mockResolvedValue(null);
      await expect(
        service.update(
          USER,
          DRAFT_ID,
          { expected_revision: 2, name: 'x' },
          schoolA,
          TENANT,
        ),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.fee_policy_versions.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ organization_id: { in: [ORG_A] } }),
        }),
      );
    });

    it('refuses to move a school draft cohort to another school grade level (cross-school)', async () => {
      prisma.fee_policy_versions.findFirst.mockResolvedValueOnce(
        draftRow({ organization_id: ORG_A }),
      );
      prisma.fee_policy_versions.updateMany.mockResolvedValue({ count: 1 });
      await expect(
        service.update(
          USER,
          DRAFT_ID,
          { expected_revision: 2, cohort_grade_level_id: GRADE_OTHER_SCHOOL },
          schoolA,
          TENANT,
        ),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.fee_policy_versions.updateMany).not.toHaveBeenCalled();
    });

    it('rejects a stale revision with a conflict', async () => {
      prisma.fee_policy_versions.findFirst.mockResolvedValue(
        draftRow({ revision: 5 }),
      );
      await expect(
        service.update(
          USER,
          DRAFT_ID,
          { expected_revision: 2, name: 'x' },
          tenantWide,
          TENANT,
        ),
      ).rejects.toThrow(ConflictException);
      expect(prisma.fee_policy_versions.updateMany).not.toHaveBeenCalled();
    });

    it('turns a lost optimistic-lock race into a conflict instead of a silent overwrite', async () => {
      prisma.fee_policy_versions.findFirst.mockResolvedValue(draftRow());
      prisma.fee_policy_versions.updateMany.mockResolvedValue({ count: 0 });
      await expect(
        service.update(
          USER,
          DRAFT_ID,
          { expected_revision: 2, name: 'x' },
          tenantWide,
          TENANT,
        ),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('list', () => {
    it('is tenant-predicated and caps the page at 100 rows', async () => {
      prisma.fee_policy_versions.findMany.mockResolvedValue([]);
      prisma.fee_policy_versions.count.mockResolvedValue(0);

      await service.list({ limit: 500 }, tenantWide, TENANT);

      expect(prisma.fee_policy_versions.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: TENANT }),
          take: 101,
        }),
      );
    });
  });
});
