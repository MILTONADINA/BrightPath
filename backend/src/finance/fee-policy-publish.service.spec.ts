import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Test } from '@nestjs/testing';
import { FeePolicyPublishService } from './fee-policy-publish.service';
import { feeGrantRows } from './fee-grant.spec-helper';
jest.mock('../auth/role-grants/session-second-factor', () => ({
  ...jest.requireActual('../auth/role-grants/session-second-factor'),
  sessionFactorProven: () => true,
}));
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';

/** FR-016 typed refusals (status from ERROR_STATUS_MAP). */
const versionConflict = {
  code: ErrorCode.FINANCE_FEE_POLICY_VERSION_CONFLICT,
  status: 409,
};
const separationOfDuties = {
  code: ErrorCode.FINANCE_SEPARATION_OF_DUTIES,
  status: 403,
};
const ambiguousDraft = {
  code: ErrorCode.FINANCE_FEE_POLICY_AMBIGUOUS,
  status: 400,
};

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '99999999-9999-4999-8999-999999999999';
const ACADEMIC_YEAR_ID = '22222222-2222-4222-8222-222222222222';
const GRADE_LEVEL_ID = '33333333-3333-4333-8333-333333333333';
const FEE_ID = '66666666-6666-4666-8666-666666666666';
const DRAFT_ID = '77777777-7777-4777-8777-777777777777';
const ORG_A = '55555555-5555-4555-8555-555555555555';
const DRAFTER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const APPROVER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

const knownRequestError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError(code, {
    code,
    clientVersion: 'test',
  });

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

/** Renders a tagged-template call to text so the SQL shape can be asserted. */
const renderTaggedSql = (strings: TemplateStringsArray, values: unknown[]) =>
  strings.reduce((text, part, index) => {
    if (index >= values.length) return text + part;
    const value = values[index];
    const fragment =
      typeof value === 'object' && value !== null && 'sql' in value
        ? String((value as { sql: unknown }).sql)
        : '?';
    return text + part + fragment;
  }, '');

const draftRow = (overrides: Record<string, unknown> = {}) => ({
  id: DRAFT_ID,
  tenant_id: TENANT,
  policy_id: DRAFT_ID,
  status: 'draft',
  revision: 3,
  version_no: null,
  organization_id: ORG_A,
  academic_year_id: ACADEMIC_YEAR_ID,
  name: 'Term 1 policy',
  cohort_grade_level_id: GRADE_LEVEL_ID,
  cohort_all_grades: false,
  currency: 'KES',
  due_rule: 'day_of_month',
  due_offset: 10,
  discount_precedence: ['sibling'],
  fee_structure_ids: [FEE_ID],
  fee_item_ids: [],
  lines: [],
  created_by: DRAFTER,
  updated_by: DRAFTER,
  published_by: null,
  published_at: null,
  ...overrides,
});

describe('FeePolicyPublishService (BP-FEE-POLICY-PUBLISH-001)', () => {
  let service: FeePolicyPublishService;
  let tx: {
    $queryRaw: jest.Mock;
    fee_policy_versions: {
      findFirst: jest.Mock;
      aggregate: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
      delete: jest.Mock;
    };
    fee_structures: { findMany: jest.Mock };
    audit_logs: { create: jest.Mock };
  };
  /** The draft row the locked read sees; null = not visible in tenant/scope. */
  let draft: Record<string, unknown> | null;
  /** A published version already committed for this policy, if any. */
  let committed: Record<string, unknown> | null;
  let prisma: {
    $transaction: jest.Mock;
    fee_policy_versions: { findFirst: jest.Mock };
  };

  beforeEach(async () => {
    draft = draftRow();
    committed = null;
    tx = {
      ...feeGrantRows(ORG_A, 'finance_approver'),
      $queryRaw: jest.fn().mockResolvedValue([]),
      fee_policy_versions: {
        // The draft read (status draft), the frozen-version policy lookup
        // (no status) and the frozen-version read (status published) are
        // distinct queries; each must keep its tenant and scope predicate.
        findFirst: jest.fn().mockImplementation(async ({ where }) => {
          if (where.status === 'draft') return draft;
          if (where.status === 'published') return committed;
          return draft ? { policy_id: draft.policy_id } : null;
        }),
        aggregate: jest.fn().mockResolvedValue({ _max: { version_no: null } }),
        create: jest
          .fn()
          .mockImplementation(async ({ data }) => ({ id: 'v1', ...data })),
        update: jest.fn(),
        updateMany: jest.fn(),
        delete: jest.fn(),
      },
      finance_fee_items: { findMany: jest.fn().mockResolvedValue([]) },
      fee_structures: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: FEE_ID,
            name: 'Tuition',
            category: 'tuition',
            amount: new Prisma.Decimal('5000'),
            billing_frequency: 'annual',
          },
        ]),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    prisma = {
      $transaction: jest.fn((cb) => cb(tx)),
      fee_policy_versions: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        FeePolicyPublishService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = moduleRef.get(FeePolicyPublishService);
  });

  const publish = (
    actor = APPROVER,
    revision = 3,
    tenant = TENANT,
    scope?: ActorOrganizationScope,
  ) =>
    service.publish(
      actor,
      DRAFT_ID,
      { expected_revision: revision },
      scope,
      tenant,
    );

  it('publishes an immutable version by a different approver, freezing the draft revision and fee amounts', async () => {
    const version = await publish();

    expect(tx.$queryRaw).toHaveBeenCalledTimes(1); // row lock taken before reading
    expect(tx.fee_policy_versions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        policy_id: DRAFT_ID,
        status: 'published',
        revision: 3,
        version_no: 1,
        currency: 'KES',
        due_rule: 'day_of_month',
        due_offset: 10,
        discount_precedence: ['sibling'],
        fee_structure_ids: [FEE_ID],
        lines: [
          {
            fee_structure_id: FEE_ID,
            billing_frequency: 'annual',
            name: 'Tuition',
            category: 'tuition',
            amount: '5000.00',
          },
        ],
        created_by: DRAFTER,
        updated_by: APPROVER,
        published_by: APPROVER,
      }),
    });
    expect(tx.fee_policy_versions.update).not.toHaveBeenCalled();
    expect(tx.fee_policy_versions.updateMany).not.toHaveBeenCalled();
    expect(tx.fee_policy_versions.delete).not.toHaveBeenCalled();
    expect(version).toEqual(
      expect.objectContaining({ status: 'published', version_no: 1 }),
    );
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        user_id: APPROVER,
        action: 'finance.fee_policy.published',
        resource_id: 'v1',
      }),
    });
  });

  it('a lock loser returns the committed version: no second version and no second audit row', async () => {
    committed = {
      id: 'frozen-v1',
      status: 'published',
      revision: 3,
      version_no: 1,
    };
    await expect(publish()).resolves.toBe(committed);
    expect(tx.fee_policy_versions.create).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
    expect(tx.fee_policy_versions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          policy_id: DRAFT_ID,
          tenant_id: TENANT,
          status: 'published',
          revision: 3,
        }),
      }),
    );
  });

  it('FR-016.b a repeat by the same approver after the draft moved on returns the frozen version; another approver is refused', async () => {
    draft = draftRow({ revision: 5 });
    committed = {
      id: 'frozen-v1',
      status: 'published',
      revision: 3,
      version_no: 1,
      published_by: APPROVER,
    };
    await expect(publish()).resolves.toBe(committed);
    committed = { ...committed, published_by: 'someone-else' };
    await expect(publish()).rejects.toMatchObject({
      message: 'Fee policy draft changed; reload and retry',
    });
    expect(tx.fee_policy_versions.create).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('numbers the next version after the latest published version of the same policy', async () => {
    tx.fee_policy_versions.aggregate.mockResolvedValue({
      _max: { version_no: 2 },
    });
    await publish();
    expect(tx.fee_policy_versions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ version_no: 3 }),
    });
  });

  it('numbers versions only from this tenant (cross-tenant aggregate, BP-FEE-POLICY-PUBLISH-001)', async () => {
    // Another tenant's published row carries the same policy_id; it must not raise this tenant's sequence.
    const rows = [
      {
        tenant_id: OTHER_TENANT,
        policy_id: DRAFT_ID,
        status: 'published',
        organization_id: null,
        version_no: 7,
      },
    ];
    tx.fee_policy_versions.aggregate.mockImplementation(async ({ where }) => {
      const versions = rows
        .filter((row) => rowMatches(row, where))
        .map((row) => row.version_no);
      return {
        _max: { version_no: versions.length ? Math.max(...versions) : null },
      };
    });
    await publish();
    expect(tx.fee_policy_versions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ version_no: 1 }),
    });
  });

  it('takes the draft row lock only inside the caller school scope', async () => {
    await publish(APPROVER, 3, TENANT, {
      tenantWide: false,
      organizationIds: [ORG_A],
    });
    const [strings, ...values] = tx.$queryRaw.mock.calls[0];
    expect(renderTaggedSql(strings, values)).toContain('organization_id = ANY');
  });

  it('denies a draft-only drafter publishing their own draft (separation of duties)', async () => {
    await expect(publish(DRAFTER)).rejects.toMatchObject(separationOfDuties);
    expect(tx.fee_policy_versions.create).not.toHaveBeenCalled();
  });

  it('denies a later editor publishing a draft they last changed (separation of duties)', async () => {
    draft = draftRow({ created_by: DRAFTER, updated_by: APPROVER });
    await expect(publish(APPROVER)).rejects.toMatchObject(separationOfDuties);
    expect(tx.fee_policy_versions.create).not.toHaveBeenCalled();
  });

  it('denies a draft in another tenant (cross-tenant): the read is tenant-predicated and finds nothing', async () => {
    draft = null;
    await expect(publish(APPROVER, 3, OTHER_TENANT)).rejects.toThrow(
      NotFoundException,
    );
    expect(tx.fee_policy_versions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: DRAFT_ID,
          tenant_id: OTHER_TENANT,
          status: 'draft',
        }),
      }),
    );
    expect(tx.fee_policy_versions.create).not.toHaveBeenCalled();
  });

  it("denies a school-scoped approver publishing another school's draft (cross-school)", async () => {
    draft = null;
    await expect(
      publish(APPROVER, 3, TENANT, {
        tenantWide: false,
        organizationIds: [ORG_A],
      }),
    ).rejects.toThrow(NotFoundException);
    expect(tx.fee_policy_versions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ organization_id: { in: [ORG_A] } }),
      }),
    );
    expect(tx.fee_policy_versions.create).not.toHaveBeenCalled();
  });

  it('rejects a stale revision so a concurrent edit cannot be published unseen', async () => {
    await expect(publish(APPROVER, 2)).rejects.toMatchObject(versionConflict);
    expect(tx.fee_policy_versions.create).not.toHaveBeenCalled();
  });

  it('refuses to publish an ambiguous draft (BP-FEE-POLICY-DRAFT-AC-001)', async () => {
    draft = draftRow({ currency: null });
    await expect(publish()).rejects.toMatchObject(ambiguousDraft);
    expect(tx.fee_policy_versions.create).not.toHaveBeenCalled();
  });

  it('refuses to publish when a referenced fee is no longer usable', async () => {
    tx.fee_structures.findMany.mockResolvedValue([]);
    await expect(publish()).rejects.toThrow(BadRequestException);
    expect(tx.fee_policy_versions.create).not.toHaveBeenCalled();
  });

  it('returns the frozen version when a concurrent publish of the same revision wins (PUBLISH-AC-001)', async () => {
    const frozen = {
      id: 'frozen-v1',
      organization_id: ORG_A,
      status: 'published',
      revision: 3,
      version_no: 1,
    };
    tx.fee_policy_versions.create.mockRejectedValue(knownRequestError('P2002'));
    prisma.fee_policy_versions.findFirst
      .mockResolvedValueOnce({ policy_id: DRAFT_ID })
      .mockResolvedValueOnce(frozen);

    await expect(publish()).resolves.toBe(frozen);
    expect(prisma.fee_policy_versions.findFirst).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          policy_id: DRAFT_ID,
          tenant_id: TENANT,
          status: 'published',
          revision: 3,
        }),
      }),
    );
  });

  it('reads the frozen version only inside the caller school scope', async () => {
    tx.fee_policy_versions.create.mockRejectedValue(knownRequestError('P2002'));
    prisma.fee_policy_versions.findFirst
      .mockResolvedValueOnce({ policy_id: DRAFT_ID })
      .mockResolvedValueOnce({ id: 'frozen-v1', organization_id: ORG_A });

    await publish(APPROVER, 3, TENANT, {
      tenantWide: false,
      organizationIds: [ORG_A],
    });
    expect(prisma.fee_policy_versions.findFirst).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ organization_id: { in: [ORG_A] } }),
      }),
    );
  });

  it('turns a concurrent duplicate publish into a conflict when no frozen version is visible yet', async () => {
    tx.fee_policy_versions.create.mockRejectedValue(knownRequestError('P2002'));
    await expect(publish()).rejects.toMatchObject(versionConflict);
  });

  it('turns a serialization failure into a retryable conflict', async () => {
    prisma.$transaction.mockRejectedValue(knownRequestError('P2034'));
    await expect(publish()).rejects.toMatchObject(versionConflict);
  });

  it('passes unrelated database errors through unchanged', async () => {
    const boom = new Error('connection reset');
    prisma.$transaction.mockRejectedValue(boom);
    await expect(publish()).rejects.toBe(boom);
  });
});
