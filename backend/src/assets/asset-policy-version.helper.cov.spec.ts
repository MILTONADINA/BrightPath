import { publishPolicyVersion } from './asset-policy-version.helper';
import { ErrorCode } from '../common/errors/error-codes';
import type { AssetCapabilityContext } from './asset-capability.helper';
import type { PrismaService } from '../prisma/prisma.service';

const ctx = {
  tenantId: 'tenant-1',
  scope: { tenantWide: true, organizationIds: [] },
} as AssetCapabilityContext;
const base = {
  organizationId: 'sch',
  measureUnit: 'each',
  valuationCurrency: 'KES',
  maintenanceRule: 'none',
  dataClass: 'INTERNAL',
  accountingPolicyRef: 'pol-1',
  effectiveFrom: '2026-01-01',
  intent_id: 'idem-test-1',
};

function db() {
  const client = {
    asset_categories: {
      findFirst: jest
        .fn()
        .mockResolvedValue({
          id: 'cat',
          organization_id: 'sch',
          asset_class_code: 'ORDINARY_FURNITURE',
        }),
    },
    asset_class_policy_versions: {
      findFirst: jest.fn().mockResolvedValue(null),
      aggregate: jest.fn(),
      create: jest.fn(),
    },
    accounting_policy_versions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    audit_logs: { create: jest.fn() },
    $transaction: jest.fn(),
  };
  client.$transaction.mockImplementation(
    async (cb: (tx: typeof client) => unknown) => cb(client),
  );
  return client;
}

describe('policy version helper uncovered branches', () => {
  it('refuses a window that ends before it starts', async () => {
    await expect(
      publishPolicyVersion({} as PrismaService, ctx, 'actor', 'cat', {
        ...base,
        effectiveTo: '2025-01-01',
      } as never),
    ).rejects.toThrow('effectiveTo must be after effectiveFrom');
  });

  it('refuses an accounting version that is not of the named policy at the school', async () => {
    const prisma = db();
    await expect(
      publishPolicyVersion(
        prisma as unknown as PrismaService,
        ctx,
        'actor',
        'cat',
        {
          ...base,
          accountingPolicyVersionId: 'ver-1',
        } as never,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ASSET_ACCOUNTING_POLICY_NOT_FOUND,
    });
    expect(prisma.accounting_policy_versions.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'ver-1',
        tenant_id: 'tenant-1',
        organization_id: 'sch',
        policy_ref: 'pol-1',
      },
      select: { id: true },
    });
  });

  it('maps a unique-key race to a reload conflict', async () => {
    const prisma = db();
    prisma.$transaction.mockRejectedValue({ code: 'P2002' });
    await expect(
      publishPolicyVersion(
        prisma as unknown as PrismaService,
        ctx,
        'actor',
        'cat',
        base as never,
      ),
    ).rejects.toThrow('Another version was published at the same time');
  });
});
