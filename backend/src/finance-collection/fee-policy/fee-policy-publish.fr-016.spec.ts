import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  FINANCE_COLLECTION_CAPABILITY_KEY,
  FinanceCollectionCapabilityGuard,
} from '../finance-collection-capability.guard';
import { FinanceCollectionCapabilityService } from '../finance-collection-capability.service';
import { grantStoreFake } from '../../auth/role-grants/role-grants.spec-helper';
import { FINANCE_COLLECTION_REQUIREMENT_KEY } from '../applicability/finance-collection-applicability.guard';
import { FeePolicyPublishService } from '../../finance/fee-policy-publish.service';
import { feeGrantRows } from '../../finance/fee-grant.spec-helper';
jest.mock('../../auth/role-grants/session-second-factor', () => ({
  ...jest.requireActual('../../auth/role-grants/session-second-factor'),
  sessionFactorProven: () => true,
}));
import { FinanceFeePolicyController } from '../../finance/finance-fee-policy.controller';

/**
 * FR-016 / BP-FEE-POLICY-PUBLISH-001 (US-19.2, BP-FEE-POLICY-PUBLISH-AC-001):
 * publish one authorized immutable fee-policy version independently of
 * invoicing. Concurrent publication freezes one exact version; unpaid invoices
 * and old versions are unchanged; draft-edit authority alone cannot publish.
 */
const SCOPE = { tenantWide: false, organizationIds: ['s1'] };

function draftRow(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'd1',
    tenant_id: 't1',
    policy_id: 'd1',
    status: 'draft',
    revision: 4,
    version_no: null,
    organization_id: 's1',
    academic_year_id: 'y1',
    name: 'Term 1 fees',
    cohort_grade_level_id: 'g1',
    cohort_all_grades: false,
    currency: 'KES',
    due_rule: 'days_after_issue',
    due_offset: 30,
    discount_precedence: ['sibling', 'staff_child'],
    fee_structure_ids: ['f1'],
    fee_item_ids: [],
    lines: [],
    created_by: 'preparer',
    updated_by: 'preparer',
    published_by: null,
    published_at: null,
    ...overrides,
  };
}

function prismaMock(frozen: unknown = null) {
  const draft = draftRow();
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'd1' }]),
    ...feeGrantRows('s1', 'finance_approver'),
    fee_policy_versions: {
      findFirst: jest
        .fn()
        .mockImplementation(({ where }) =>
          Promise.resolve(where.status === 'published' ? frozen : draft),
        ),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'v2', ...data }),
        ),
      update: jest.fn(),
      updateMany: jest.fn(),
      aggregate: jest.fn().mockResolvedValue({ _max: { version_no: 1 } }),
    },
    finance_fee_items: { findMany: jest.fn().mockResolvedValue([]) },
    fee_structures: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'f1',
          name: 'Tuition',
          category: 'tuition',
          amount: new Prisma.Decimal('1500.5'),
          billing_frequency: 'annual',
        },
      ]),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    invoices: { create: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn().mockImplementation((fn) => fn(tx)),
  };
  return { prisma, tx };
}

function guardContext(capability: string) {
  const req = {
    user: { tenant_id: 't1', sub: 'preparer' },
    organizationScope: undefined,
  };
  const reflector = {
    getAllAndOverride: () => capability,
  } as unknown as Reflector;
  const ctx = {
    getHandler: () => FinanceFeePolicyController.prototype.publishFeePolicy,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => req }),
  };
  return { reflector, ctx: ctx as never };
}

describe('FR-016 fee-policy publish (BP-FEE-POLICY-PUBLISH-001)', () => {
  it('the publish route requires the distinct publish capability and its own requirement row', () => {
    const handler = FinanceFeePolicyController.prototype.publishFeePolicy;
    expect(
      Reflect.getMetadata(FINANCE_COLLECTION_CAPABILITY_KEY, handler),
    ).toBe('finance.fee.publish');
    expect(
      Reflect.getMetadata(FINANCE_COLLECTION_REQUIREMENT_KEY, handler),
    ).toBe('BP-FEE-POLICY-PUBLISH-001');
  });

  it('a caller holding only draft-edit authority is refused at publish', async () => {
    const { reflector, ctx } = guardContext('finance.fee.publish');
    const grants = {
      organizationsWith: jest.fn((_t: string, _a: string, cap: string) =>
        Promise.resolve(cap === 'finance.fee.draft' ? ['s1'] : []),
      ),
    };
    const guard = new FinanceCollectionCapabilityGuard(
      reflector,
      grants as never,
    );
    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(grants.organizationsWith).toHaveBeenCalledWith(
      't1',
      'preparer',
      'finance.fee.publish',
    );
  });

  it('LB-06-F06: publish is denied by default to a caller holding no grant', async () => {
    const { reflector, ctx } = guardContext('finance.fee.publish');
    const guard = new FinanceCollectionCapabilityGuard(
      reflector,
      new FinanceCollectionCapabilityService(grantStoreFake() as never),
    );
    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('the drafter cannot approve their own draft', async () => {
    const { prisma, tx } = prismaMock();
    const service = new FeePolicyPublishService(prisma as never);
    await expect(
      service.publish('preparer', 'd1', { expected_revision: 4 }, SCOPE, 't1'),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_SEPARATION_OF_DUTIES });
    expect(tx.fee_policy_versions.create).not.toHaveBeenCalled();
  });

  it('freezes one new immutable version with exact lines and an in-transaction audit row; invoices and old versions are untouched', async () => {
    const { prisma, tx } = prismaMock();
    const service = new FeePolicyPublishService(prisma as never);
    const version = await service.publish(
      'approver',
      'd1',
      { expected_revision: 4 },
      SCOPE,
      't1',
    );
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      // FR-019.l: a grant that ended during the wait for the lock is seen.
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      timeout: 10_000,
    });
    expect(tx.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
      tx.$queryRaw.mock.invocationCallOrder[0],
    );
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(version).toMatchObject({
      status: 'published',
      policy_id: 'd1',
      revision: 4,
      version_no: 2,
      published_by: 'approver',
      created_by: 'preparer',
      lines: [
        {
          fee_structure_id: 'f1',
          name: 'Tuition',
          category: 'tuition',
          amount: '1500.50',
        },
      ],
    });
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 't1',
        user_id: 'approver',
        action: 'finance.fee_policy.published',
        resource_id: 'v2',
        resource_type: 'FeePolicyVersion',
      }),
    });
    expect(tx.fee_policy_versions.update).not.toHaveBeenCalled();
    expect(tx.fee_policy_versions.updateMany).not.toHaveBeenCalled();
    expect(tx.invoices.create).not.toHaveBeenCalled();
    expect(tx.invoices.update).not.toHaveBeenCalled();
    expect(tx.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('the second concurrent publisher of the same revision receives the frozen version, with no second version or audit', async () => {
    const frozen = {
      id: 'v1',
      status: 'published',
      policy_id: 'd1',
      revision: 4,
      version_no: 2,
    };
    const { prisma, tx } = prismaMock(frozen);
    const service = new FeePolicyPublishService(prisma as never);
    await expect(
      service.publish('approver2', 'd1', { expected_revision: 4 }, SCOPE, 't1'),
    ).resolves.toBe(frozen);
    expect(tx.fee_policy_versions.create).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('a unique-index loss (P2002) returns the version the winner froze', async () => {
    const frozen = {
      id: 'v1',
      status: 'published',
      revision: 4,
      organization_id: 's1',
    };
    const { prisma } = prismaMock(frozen);
    prisma.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('unique', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    const service = new FeePolicyPublishService(prisma as never);
    await expect(
      service.publish('approver', 'd1', { expected_revision: 4 }, SCOPE, 't1'),
    ).resolves.toBe(frozen);
  });

  it('a serialization loss with nothing committed is a version conflict, never a second version', async () => {
    const { prisma } = prismaMock(null);
    prisma.$transaction.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('serialize', {
        code: 'P2034',
        clientVersion: 'test',
      }),
    );
    const service = new FeePolicyPublishService(prisma as never);
    await expect(
      service.publish('approver', 'd1', { expected_revision: 4 }, SCOPE, 't1'),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_FEE_POLICY_VERSION_CONFLICT,
    });
  });

  it('a stale expected revision is refused', async () => {
    const { prisma, tx } = prismaMock();
    const service = new FeePolicyPublishService(prisma as never);
    await expect(
      service.publish('approver', 'd1', { expected_revision: 3 }, SCOPE, 't1'),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_FEE_POLICY_VERSION_CONFLICT,
    });
    expect(tx.fee_policy_versions.create).not.toHaveBeenCalled();
  });
});

describe('BP-FEE-POLICY-PUBLISH-001 US-19.2 publish one immutable fee-policy version independently of invoicing', () => {
  it('BP-FEE-POLICY-PUBLISH-001 US-19.2 a stale revision or a draft of a sibling school is refused with nothing frozen, and the one publish reads the draft under tenant and capability schools only', async () => {
    const stale = prismaMock();
    await expect(
      new FeePolicyPublishService(stale.prisma as never).publish(
        'approver',
        'd1',
        { expected_revision: 3 },
        SCOPE,
        't1',
      ),
    ).rejects.toBeDefined();
    expect(stale.tx.fee_policy_versions.create).not.toHaveBeenCalled();
    expect(stale.tx.audit_logs.create).not.toHaveBeenCalled();

    // Where the draft is not found for the caller's tenant and schools, nothing publishes.
    const sibling = prismaMock();
    sibling.tx.fee_policy_versions.findFirst.mockResolvedValue(null);
    const otherScope = { tenantWide: false, organizationIds: ['s2'] };
    await expect(
      new FeePolicyPublishService(sibling.prisma as never).publish(
        'approver',
        'd1',
        { expected_revision: 4 },
        otherScope,
        't1',
      ),
    ).rejects.toMatchObject({ status: 404 });
    const where =
      sibling.tx.fee_policy_versions.findFirst.mock.calls[0][0].where;
    expect(where).toMatchObject({ id: 'd1', tenant_id: 't1', status: 'draft' });
    expect(JSON.stringify(where)).toContain('s2');
    expect(JSON.stringify(where)).not.toContain('"s1"');
    expect(sibling.tx.fee_policy_versions.create).not.toHaveBeenCalled();

    // The accepted publish bumps the version once and issues no invoice.
    const ok = prismaMock();
    const version = await new FeePolicyPublishService(
      ok.prisma as never,
    ).publish('approver', 'd1', { expected_revision: 4 }, SCOPE, 't1');
    expect(version).toMatchObject({ version_no: 2, status: 'published' });
    expect(ok.tx.fee_policy_versions.create).toHaveBeenCalledTimes(1);
    expect(ok.tx.invoices.create).not.toHaveBeenCalled();
  });
});
