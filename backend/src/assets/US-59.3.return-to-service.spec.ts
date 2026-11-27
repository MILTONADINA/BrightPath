import { PrismaService } from '../prisma/prisma.service';
import {
  ASSET_IN_SERVICE_STATUSES,
  assertReturnToServiceAllowed,
} from './asset-return-to-service.guard';
import { updateScopedAsset } from './assets-write.helper';
import { AssetCategoriesService } from './asset-categories.service';
import { AssetsReadsService } from './assets-reads.service';

/**
 * US-59.3 (BP-BLUEPRINT-0752-001, FR-006): missing or stale acceptance prevents
 * return to service. Scenario "Maintenance completes only with current
 * acceptance evidence": an asset out of service with an open work order and no
 * completion for the work order's current version stays out of service.
 * Written for the batch run; not executed by the builder.
 */
const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '70000000-0000-4000-8000-000000000001';
const ASSET = '30000000-0000-4000-8000-000000000001';
const ORDER = '20000000-0000-4000-8000-000000000001';
const ADMIN = '40000000-0000-4000-8000-000000000003';

const outOfService = {
  id: ASSET,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  status: 'under_repair',
};

function db(opts: { open?: unknown[]; accepted?: unknown } = {}) {
  return {
    maintenance_requests: {
      findMany: jest.fn().mockResolvedValue(opts.open ?? []),
    },
    maintenance_completions: {
      findFirst: jest.fn().mockResolvedValue(opts.accepted ?? null),
    },
  };
}

describe('US-59.3 an asset returns to service only from accepted work', () => {
  it.each(ASSET_IN_SERVICE_STATUSES)(
    'refuses %s while an open work order has no current-version acceptance',
    async (next) => {
      const prisma = db({ open: [{ id: ORDER, work_order_version: 2 }] });
      await expect(
        assertReturnToServiceAllowed(prisma as never, outOfService, next),
      ).rejects.toMatchObject({
        response: { code: 'MAINTENANCE.RETURN_TO_SERVICE.ACCEPTANCE_MISSING' },
        status: 422,
      });
      expect(prisma.maintenance_requests.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: TENANT,
            organization_id: SCHOOL,
            asset_id: ASSET,
            status: { notIn: ['completed', 'cancelled'] },
          }),
        }),
      );
      expect(prisma.maintenance_completions.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: TENANT,
            organization_id: SCHOOL,
            maintenance_request_id: ORDER,
            work_order_version: 2,
          },
        }),
      );
    },
  );

  it('allows return to service once the current version has an accepted completion', async () => {
    const prisma = db({
      open: [{ id: ORDER, work_order_version: 2 }],
      accepted: { id: 'c-1' },
    });
    await expect(
      assertReturnToServiceAllowed(prisma as never, outOfService, 'in_use'),
    ).resolves.toBeUndefined();
  });

  it('allows return when no open work order exists for the asset', async () => {
    const prisma = db();
    await expect(
      assertReturnToServiceAllowed(prisma as never, outOfService, 'available'),
    ).resolves.toBeUndefined();
  });

  it('does not gate a move to an out-of-service status or between in-service statuses', async () => {
    const prisma = db({ open: [{ id: ORDER, work_order_version: 2 }] });
    await assertReturnToServiceAllowed(
      prisma as never,
      outOfService,
      'disposed',
    );
    await assertReturnToServiceAllowed(
      prisma as never,
      { ...outOfService, status: 'in_use' },
      'assigned',
    );
    await assertReturnToServiceAllowed(
      prisma as never,
      outOfService,
      undefined,
    );
    expect(prisma.maintenance_requests.findMany).not.toHaveBeenCalled();
  });

  it('PATCH /assets/:id cannot move an out-of-service asset back while acceptance is missing', async () => {
    const prisma: any = {
      ...db({ open: [{ id: ORDER, work_order_version: 2 }] }),
      assets: { update: jest.fn() },
    };
    const categories = {
      getUserTenant: jest.fn().mockResolvedValue(TENANT),
    } as unknown as AssetCategoriesService;
    const reads = {
      findOneForCapability: jest.fn().mockResolvedValue(outOfService),
    } as unknown as AssetsReadsService;
    await expect(
      updateScopedAsset(
        prisma as PrismaService,
        categories,
        reads,
        ASSET,
        { status: 'available' },
        ADMIN,
      ),
    ).rejects.toMatchObject({
      response: { code: 'MAINTENANCE.RETURN_TO_SERVICE.ACCEPTANCE_MISSING' },
    });
    expect(prisma.assets.update).not.toHaveBeenCalled();
  });
});
