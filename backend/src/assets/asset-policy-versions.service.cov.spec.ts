jest.mock('./asset-capability.helper', () => ({
  resolveAssetCapability: jest.fn(),
}));
jest.mock('./asset-policy-scope.helper', () => ({
  assertPolicySchool: jest.fn(),
  policyListSchoolFilter: jest.fn().mockReturnValue({}),
}));
import { resolveAssetCapability } from './asset-capability.helper';
import { assertPolicySchool } from './asset-policy-scope.helper';
import { AssetPolicyVersionsService } from './asset-policy-versions.service';
import type { PrismaService } from '../prisma/prisma.service';

const ctx = {
  tenantId: 'tenant-1',
  scope: { tenantWide: false, organizationIds: ['sch'] },
};

describe('policy versions service school filter', () => {
  beforeEach(() => {
    (resolveAssetCapability as jest.Mock).mockResolvedValue(ctx);
    (assertPolicySchool as jest.Mock).mockReset();
  });

  it('checks the school before listing versions', async () => {
    const prisma = {
      asset_categories: {
        findFirst: jest.fn().mockResolvedValue({ id: 'cat' }),
      },
      asset_class_policy_versions: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    const svc = new AssetPolicyVersionsService(
      prisma as unknown as PrismaService,
    );
    await svc.listVersions('user-1', 'cat', { organizationId: 'sch' } as never);
    expect(assertPolicySchool).toHaveBeenCalledWith(
      prisma,
      'tenant-1',
      ctx.scope,
      'sch',
    );
  });

  it('checks the school before listing approvals', async () => {
    const prisma = {
      asset_class_approval_declarations: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    const svc = new AssetPolicyVersionsService(
      prisma as unknown as PrismaService,
    );
    await svc.listApprovals('user-1', 'ORDINARY_FURNITURE', {
      organizationId: 'sch',
    } as never);
    expect(assertPolicySchool).toHaveBeenCalledWith(
      prisma,
      'tenant-1',
      ctx.scope,
      'sch',
    );
  });
});
