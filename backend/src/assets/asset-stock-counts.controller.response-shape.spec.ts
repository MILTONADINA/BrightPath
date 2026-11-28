import { Prisma } from '@prisma/client';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AssetStockCountsController } from './asset-stock-counts.controller';
import { AssetStockCountsService } from './asset-stock-counts.service';
import { AssetStockCorrectionDto } from './dto/asset-stock-ledger.dto';
import { fakePrisma, modelRow, uuid } from './asset-response-shape.spec-helper';

jest.mock('./asset-capability.helper', () => ({
  resolveAssetCapability: jest.fn(),
}));
jest.mock('./asset-stock-item.helper', () => ({
  ...jest.requireActual<object>('./asset-stock-item.helper'),
  lockStockItem: jest.fn(),
}));
jest.mock('./asset-stock-reconciliation.helper', () => ({
  ...jest.requireActual<object>('./asset-stock-reconciliation.helper'),
  refreshStockProjection: jest.fn(),
}));

import { resolveAssetCapability } from './asset-capability.helper';
import { lockStockItem } from './asset-stock-item.helper';

/** INV-CONTRACT-023: the variance-correction route publishes what approveStockCorrection returns. */
const TENANT = uuid(1);
const OPENER = uuid(2);
const APPROVER = uuid(3);
const SCHOOL = uuid(4);
const ITEM = uuid(5);
const VARIANCE = uuid(6);

describe('INV-CONTRACT-023 stock correction responses match their published DTO', () => {
  it('correctVariance: first write and replay', async () => {
    jest.mocked(resolveAssetCapability).mockResolvedValue({
      tenantId: TENANT,
      scope: { tenantWide: false, organizationIds: [SCHOOL] },
    } as never);
    jest.mocked(lockStockItem).mockResolvedValue({
      id: ITEM,
      organization_id: SCHOOL,
      unit: 'each',
      asset_class_code: 'ORDINARY_FURNITURE',
      is_active: true,
    });
    const prisma = fakePrisma();
    prisma.stock_variances.findFirst.mockResolvedValue(
      modelRow('stock_variances', {
        id: VARIANCE,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        item_id: ITEM,
        variance_quantity: new Prisma.Decimal('-2'),
        unit: 'each',
        opened_by: OPENER,
      }),
    );
    prisma.stock_counts.findFirst.mockResolvedValue(
      modelRow('stock_counts', { tenant_id: TENANT, item_id: ITEM }),
    );
    const svc = new AssetStockCountsService(prisma as never);
    const body = Object.assign(new AssetStockCorrectionDto(), {
      intent_id: uuid(7),
      reason: 'Recount confirmed two chairs broken',
    });
    const first = await svc.correctVariance(APPROVER, VARIANCE, body);
    prisma.stock_corrections.findFirst.mockResolvedValueOnce(first.correction);
    const replay = await svc.correctVariance(APPROVER, VARIANCE, body);
    expect([first.replayed, replay.replayed]).toEqual([false, true]);
    for (const value of [first, replay]) {
      expect(
        routeResponseMismatches(
          AssetStockCountsController,
          'correctVariance',
          value,
        ),
      ).toEqual([]);
    }
  });
});
