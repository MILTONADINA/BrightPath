import { AssetStockModelService } from './asset-stock-model.service';
import { AssetAcquisitionService } from './asset-acquisition.service';
import { resolveAssetCapability } from './asset-capability.helper';
import { valueAsset } from './asset-valuation.helper';
import {
  readAssetRegister,
  readCustodyHistory,
} from './asset-register-read.helper';
import {
  readHandover,
  recordHandoverOutcome,
} from './asset-custody-outcome.helper';
import { readStockRecords } from './asset-stock-ledger-read.helper';
import { readAcquisitions } from './asset-acquisition.helper';
import {
  appendConditionEvent,
  readConditionHistory,
} from './asset-condition.helper';

jest.mock('./asset-capability.helper', () => ({
  resolveAssetCapability: jest.fn(),
}));
jest.mock('./asset-valuation.helper', () => ({ valueAsset: jest.fn() }));
jest.mock('./asset-register-read.helper', () => ({
  readAssetRegister: jest.fn(),
  readCustodyHistory: jest.fn(),
}));
jest.mock('./asset-custody-outcome.helper', () => ({
  ...jest.requireActual<object>('./asset-custody-outcome.helper'),
  readHandover: jest.fn(),
  recordHandoverOutcome: jest.fn(),
}));
jest.mock('./asset-stock-ledger-read.helper', () => ({
  readStockRecords: jest.fn(),
}));
jest.mock('./asset-acquisition.helper', () => ({
  readAcquisitions: jest.fn(),
}));
jest.mock('./asset-condition.helper', () => ({
  appendConditionEvent: jest.fn(),
  readConditionHistory: jest.fn(),
}));

/**
 * FR-014: every read resolves exactly one capability, then passes only the
 * caller's tenant and de-duplicated school leaves to the domain helper. A
 * tenant-wide grant with no school leaf is refused before any read.
 */
describe('AssetStockModelService / AssetAcquisitionService leaf scoping', () => {
  const cap = resolveAssetCapability as jest.Mock;
  const prisma = {} as never;
  const ctx = { tenantId: 't1', leafIds: ['o1', 'o2'] };
  const model = new AssetStockModelService(prisma);
  const acq = new AssetAcquisitionService(prisma);
  const q = { limit: 5 } as never;
  const dto = { outcome: 'REJECTED' } as never;

  beforeEach(() => {
    jest.clearAllMocks();
    cap.mockResolvedValue({
      tenantId: 't1',
      scope: { organizationIds: ['o1', 'o2', 'o1'] },
    });
  });

  it.each([
    [
      'valuation',
      () => model.valuation('u', 'a1', '2026-01-01'),
      'asset.valuation.read',
      valueAsset,
      [prisma, ctx, 'u', 'a1', '2026-01-01'],
    ],
    [
      'register',
      () => model.register('u', q),
      'asset.register.read',
      readAssetRegister,
      [prisma, ctx, q],
    ],
    [
      'custodyHistory',
      () => model.custodyHistory('u', 'a1', q),
      'asset.custody.history.read',
      readCustodyHistory,
      [prisma, ctx, 'a1', q],
    ],
    [
      'handover',
      () => model.handover('u', 'h1'),
      'asset.custody.outcome.read',
      readHandover,
      [prisma, ctx, 'h1'],
    ],
    [
      'recordOutcome',
      () => model.recordOutcome('u', 'h1', dto),
      'asset.custody.outcome.reject',
      recordHandoverOutcome,
      [prisma, ctx, 'u', 'h1', dto],
    ],
    [
      'stockRecords',
      () => model.stockRecords('u', 'i1', 'counts', q),
      'asset.stock.ledger.read',
      readStockRecords,
      [prisma, ctx, 'i1', 'counts', q],
    ],
    [
      'acquisitions',
      () => acq.acquisitions('u', 'a1', q),
      'asset.acquisition.read',
      readAcquisitions,
      [prisma, ctx, 'a1', q],
    ],
    [
      'conditionHistory',
      () => acq.conditionHistory('u', 'a1', q),
      'asset.condition.history.read',
      readConditionHistory,
      [prisma, ctx, 'a1', q],
    ],
    [
      'appendCondition',
      () => acq.appendCondition('u', 'a1', dto),
      'asset.condition.append',
      appendConditionEvent,
      [prisma, ctx, 'u', 'a1', dto],
    ],
  ] as const)(
    '%s resolves its capability and scopes to leaves',
    async (_n, call, capability, helper, args) => {
      (helper as jest.Mock).mockResolvedValue({ ok: _n });
      await expect(call()).resolves.toEqual({ ok: _n });
      expect(cap).toHaveBeenCalledWith(prisma, 'u', capability);
      expect(helper).toHaveBeenCalledWith(...args);
    },
  );

  it('refuses a caller with no school-leaf grant before any read', async () => {
    cap.mockResolvedValue({ tenantId: 't1', scope: { organizationIds: [] } });
    await expect(model.register('u', q)).rejects.toMatchObject({
      code: 'ASSET.SCOPE.LEAF_GRANT_REQUIRED',
    });
    await expect(acq.acquisitions('u', 'a1', q)).rejects.toThrow();
    expect(readAssetRegister).not.toHaveBeenCalled();
    expect(readAcquisitions).not.toHaveBeenCalled();
  });

  it('propagates a capability denial', async () => {
    cap.mockRejectedValue(new Error('AUTH.ROLE.INSUFFICIENT'));
    await expect(model.valuation('u', 'a1', 'x')).rejects.toThrow(
      'AUTH.ROLE.INSUFFICIENT',
    );
    expect(valueAsset).not.toHaveBeenCalled();
  });
});
