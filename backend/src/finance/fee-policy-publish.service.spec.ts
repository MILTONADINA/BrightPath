import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { FeePolicyPublishService } from './fee-policy-publish.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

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

const draftRow = (overrides: Record<string, unknown> = {}) => ({
  id: DRAFT_ID,
  tenant_id: TENANT,
  policy_id: DRAFT_ID,
  status: 'draft',
  revision: 3,
  version_no: null,
  organization_id: null,
  academic_year_id: ACADEMIC_YEAR_ID,
  name: 'Term 1 policy',
  cohort_grade_level_id: GRADE_LEVEL_ID,
  cohort_all_grades: false,
  currency: 'KES',
  due_rule: 'day_of_month',
  due_offset: 10,
  discount_precedence: ['sibling'],
  fee_structure_ids: [FEE_ID],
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
  };
  let prisma: { $transaction: jest.Mock };

  beforeEach(() => {
    tx = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      fee_policy_versions: {
        findFirst: jest.fn().mockResolvedValue(draftRow()),
        aggregate: jest.fn().mockResolvedValue({ _max: { version_no: null } }),
        create: jest
          .fn()
          .mockImplementation(async ({ data }) => ({ id: 'v1', ...data })),
        update: jest.fn(),
        updateMany: jest.fn(),
        delete: jest.fn(),
      },
      fee_structures: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: FEE_ID,
            name: 'Tuition',
            category: 'tuition',
            amount: new Prisma.Decimal('5000'),
          },
        ]),
      },
    };
    prisma = { $transaction: jest.fn((cb) => cb(tx)) };
    service = new FeePolicyPublishService(prisma as unknown as PrismaService);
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

  it('denies a draft-only drafter publishing their own draft (separation of duties)', async () => {
    await expect(publish(DRAFTER)).rejects.toThrow(ForbiddenException);
    expect(tx.fee_policy_versions.create).not.toHaveBeenCalled();
  });

  it('denies a later editor publishing a draft they last changed (separation of duties)', async () => {
    tx.fee_policy_versions.findFirst.mockResolvedValue(
      draftRow({ created_by: DRAFTER, updated_by: APPROVER }),
    );
    await expect(publish(APPROVER)).rejects.toThrow(ForbiddenException);
    expect(tx.fee_policy_versions.create).not.toHaveBeenCalled();
  });

  it('denies a draft in another tenant (cross-tenant): the read is tenant-predicated and finds nothing', async () => {
    tx.fee_policy_versions.findFirst.mockResolvedValue(null);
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
    tx.fee_policy_versions.findFirst.mockResolvedValue(null);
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
    await expect(publish(APPROVER, 2)).rejects.toThrow(ConflictException);
    expect(tx.fee_policy_versions.create).not.toHaveBeenCalled();
  });

  it('refuses to publish an ambiguous draft (BP-FEE-POLICY-DRAFT-AC-001)', async () => {
    tx.fee_policy_versions.findFirst.mockResolvedValue(
      draftRow({ currency: null }),
    );
    await expect(publish()).rejects.toThrow(BadRequestException);
    expect(tx.fee_policy_versions.create).not.toHaveBeenCalled();
  });

  it('refuses to publish when a referenced fee is no longer usable', async () => {
    tx.fee_structures.findMany.mockResolvedValue([]);
    await expect(publish()).rejects.toThrow(BadRequestException);
    expect(tx.fee_policy_versions.create).not.toHaveBeenCalled();
  });

  it('turns a concurrent duplicate publish of the same revision into one conflict (PUBLISH-AC-001)', async () => {
    tx.fee_policy_versions.create.mockRejectedValue(knownRequestError('P2002'));
    await expect(publish()).rejects.toThrow(ConflictException);
  });

  it('turns a serialization failure into a retryable conflict', async () => {
    prisma.$transaction.mockRejectedValue(knownRequestError('P2034'));
    await expect(publish()).rejects.toThrow(ConflictException);
  });

  it('passes unrelated database errors through unchanged', async () => {
    const boom = new Error('connection reset');
    prisma.$transaction.mockRejectedValue(boom);
    await expect(publish()).rejects.toBe(boom);
  });
});
