import { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';
import { DomainException } from '../../common/errors/domain.exception';
import { FINANCE_COLLECTION_CAPABILITY_KEY } from '../finance-collection-capability.guard';
import { FINANCE_COLLECTION_REQUIREMENT_KEY } from '../applicability/finance-collection-applicability.guard';
import { FeePolicyService } from '../../finance/fee-policy.service';
import { FeePolicyPublishService } from '../../finance/fee-policy-publish.service';
import { feeGrantRows } from '../../finance/fee-grant.spec-helper';
jest.mock('../../auth/role-grants/session-second-factor', () => ({
  ...jest.requireActual('../../auth/role-grants/session-second-factor'),
  sessionFactorProven: () => true,
}));
import { FinanceFeePolicyController } from '../../finance/finance-fee-policy.controller';
import {
  feePolicyAmbiguities,
  FeePolicyDraftShape,
} from '../../finance/fee-policy-validation.helper';

jest.mock('../../finance/fee-structure-organization-scope.helper', () => ({
  resolveFeeStructureCreateOrganization: jest.fn().mockResolvedValue('s1'),
}));

/**
 * FR-015 / BP-FEE-POLICY-DRAFT-001 (US-19.1, BP-FEE-POLICY-DRAFT-AC-001):
 * one scoped, versioned fee-policy draft kept apart from individual fee items.
 * An ambiguous draft cannot publish (and so cannot issue obligations), and
 * editing the draft preserves the prior published interpretation.
 */
const SCOPE = { tenantWide: false, organizationIds: ['s1'] };
const COMPLETE: FeePolicyDraftShape = {
  cohort_grade_level_id: 'g1',
  cohort_all_grades: false,
  currency: 'KES',
  due_rule: 'days_after_issue',
  due_offset: 30,
  discount_precedence: ['sibling', 'staff_child'],
  fee_structure_ids: ['f1'],
  fee_item_ids: [],
};

function draftRow(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'd1',
    tenant_id: 't1',
    policy_id: 'd1',
    status: 'draft',
    revision: 3,
    version_no: null,
    organization_id: 's1',
    academic_year_id: 'y1',
    name: 'Term 1 fees',
    ...COMPLETE,
    lines: [],
    created_by: 'preparer',
    updated_by: 'preparer',
    published_by: null,
    published_at: null,
    ...overrides,
  };
}

function prismaMock(draft = draftRow()) {
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: draft.id }]),
    ...feeGrantRows('s1', 'finance_approver'),
    fee_policy_versions: {
      findFirst: jest
        .fn()
        .mockImplementation(({ where }) =>
          Promise.resolve(where.status === 'published' ? null : draft),
        ),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'new', ...data }),
        ),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      aggregate: jest.fn().mockResolvedValue({ _max: { version_no: 1 } }),
    },
    fee_structures: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'f1',
          name: 'Tuition',
          category: 'tuition',
          amount: new Prisma.Decimal('1500.00'),
          billing_frequency: 'annual',
        },
      ]),
    },
    academic_years: { findFirst: jest.fn().mockResolvedValue({ id: 'y1' }) },
    grade_levels: { findFirst: jest.fn().mockResolvedValue({ id: 'g1' }) },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    invoices: { updateMany: jest.fn(), update: jest.fn(), create: jest.fn() },
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn().mockImplementation((fn) => fn(tx)),
  };
  return { prisma, tx };
}

describe('FR-015 fee-policy draft (BP-FEE-POLICY-DRAFT-001)', () => {
  it('draft routes declare the draft requirement row; edits need the draft capability only, reads admit draft or publish (O-19-1)', () => {
    const proto = FinanceFeePolicyController.prototype;
    for (const handler of [proto.createFeePolicy, proto.updateFeePolicy]) {
      expect(
        Reflect.getMetadata(FINANCE_COLLECTION_CAPABILITY_KEY, handler),
      ).toBe('finance.fee.draft');
      expect(
        Reflect.getMetadata(FINANCE_COLLECTION_REQUIREMENT_KEY, handler),
      ).toBe('BP-FEE-POLICY-DRAFT-001');
    }
    for (const handler of [proto.listFeePolicies, proto.getFeePolicy]) {
      expect(
        Reflect.getMetadata(FINANCE_COLLECTION_CAPABILITY_KEY, handler),
      ).toEqual({
        anyOf: ['finance.fee.draft', 'finance.fee.publish'],
      });
      expect(
        Reflect.getMetadata(FINANCE_COLLECTION_REQUIREMENT_KEY, handler),
      ).toBe('BP-FEE-POLICY-DRAFT-001');
    }
  });

  it('creates a versioned draft row separate from fee items, with its audit row in the same transaction', async () => {
    const { prisma, tx } = prismaMock();
    const service = new FeePolicyService(prisma as never);
    await service.create(
      'preparer',
      { name: 'Term 1 fees', academic_year_id: 'y1', ...COMPLETE } as never,
      SCOPE,
      't1',
    );
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    const data = tx.fee_policy_versions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      status: 'draft',
      revision: 1,
      tenant_id: 't1',
      organization_id: 's1',
      fee_structure_ids: ['f1'],
    });
    expect(data.policy_id).toBe(data.id);
    expect(data).not.toHaveProperty('version_no');
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 't1',
        action: 'finance.fee_policy.draft_created',
        resource_type: 'FeePolicyVersion',
      }),
    });
  });

  it.each<[string, Partial<FeePolicyDraftShape>, string]>([
    ['no cohort', { cohort_grade_level_id: null }, 'cohort'],
    ['both grade and all-grades', { cohort_all_grades: true }, 'cohort'],
    ['missing currency', { currency: null }, 'currency'],
    ['lowercase currency', { currency: 'kes' }, 'currency'],
    ['missing due rule', { due_rule: null, due_offset: null }, 'due_rule'],
    [
      'out-of-range due offset',
      { due_rule: 'day_of_month', due_offset: 40 },
      'due_rule',
    ],
    [
      'empty discount precedence',
      { discount_precedence: [] },
      'discount_precedence',
    ],
    [
      'duplicate discount precedence',
      { discount_precedence: ['Sibling', 'sibling '] },
      'discount_precedence',
    ],
  ])('flags %s as ambiguous', (_label, patch, field) => {
    expect(feePolicyAmbiguities({ ...COMPLETE, ...patch })).toContain(field);
  });

  it('a complete draft has no ambiguity', () => {
    expect(feePolicyAmbiguities(COMPLETE)).toEqual([]);
  });

  it('an ambiguous draft cannot publish, so it creates no version and can issue no obligation', async () => {
    const { prisma, tx } = prismaMock(
      draftRow({ discount_precedence: ['sibling', 'SIBLING'] }),
    );
    const publisher = new FeePolicyPublishService(prisma as never);
    const attempt = publisher.publish(
      'approver',
      'd1',
      { expected_revision: 3 },
      SCOPE,
      't1',
    );
    await expect(attempt).rejects.toBeInstanceOf(DomainException);
    await expect(attempt).rejects.toMatchObject({
      code: ErrorCode.FINANCE_FEE_POLICY_AMBIGUOUS,
    });
    expect(tx.fee_policy_versions.create).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
    expect(tx.invoices.create).not.toHaveBeenCalled();
  });

  it('editing touches only the draft row at the expected revision and audits in the same transaction', async () => {
    const { prisma, tx } = prismaMock();
    const service = new FeePolicyService(prisma as never);
    await service.update(
      'preparer',
      'd1',
      { expected_revision: 3, currency: 'UGX' } as never,
      SCOPE,
      't1',
    );
    const call = tx.fee_policy_versions.updateMany.mock.calls[0][0];
    expect(call.where).toMatchObject({
      id: 'd1',
      tenant_id: 't1',
      status: 'draft',
      revision: 3,
      organization_id: { in: ['s1'] },
    });
    expect(call.data).toMatchObject({
      currency: 'UGX',
      revision: { increment: 1 },
    });
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'finance.fee_policy.draft_updated',
      }),
    });
    // The published version keeps its frozen interpretation: nothing else is written.
    expect(tx.fee_policy_versions.create).not.toHaveBeenCalled();
    expect(tx.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('a stale revision is refused before any write', async () => {
    const { prisma, tx } = prismaMock();
    const service = new FeePolicyService(prisma as never);
    await expect(
      service.update(
        'preparer',
        'd1',
        { expected_revision: 2 } as never,
        SCOPE,
        't1',
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_FEE_POLICY_VERSION_CONFLICT,
    });
    expect(tx.fee_policy_versions.updateMany).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('a concurrent edit that wins the revision race makes the loser conflict and roll back its audit', async () => {
    const { prisma, tx } = prismaMock();
    tx.fee_policy_versions.updateMany.mockResolvedValue({ count: 0 });
    const service = new FeePolicyService(prisma as never);
    await expect(
      service.update(
        'preparer',
        'd1',
        { expected_revision: 3 } as never,
        SCOPE,
        't1',
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_FEE_POLICY_VERSION_CONFLICT,
    });
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('a published version is not editable through the draft path', async () => {
    const { prisma, tx } = prismaMock();
    tx.fee_policy_versions.findFirst.mockResolvedValue(null);
    const service = new FeePolicyService(prisma as never);
    await expect(
      service.update(
        'preparer',
        'p1',
        { expected_revision: 1 } as never,
        SCOPE,
        't1',
      ),
    ).rejects.toThrow('Fee policy draft not found');
    expect(tx.fee_policy_versions.updateMany).not.toHaveBeenCalled();
  });
});
