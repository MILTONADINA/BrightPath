import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';

jest.mock('../../common/capabilities/asset-stock-journeys.capabilities', () => ({
  ...jest.requireActual('../../common/capabilities/asset-stock-journeys.capabilities'),
  // Test-only grant so the isolation probes reach the scope check.
  ASSET_JOURNEY_CAPABILITY_GRANTS: { 'asset.report.view': ['test_role'] },
}));
jest.mock('../../common/organization-scope.helper', () => ({
  ...jest.requireActual('../../common/organization-scope.helper'),
  resolveActorCapabilityOrganizationScope: jest.fn(),
}));
import { resolveActorCapabilityOrganizationScope } from '../../common/organization-scope.helper';
import { resolveJourneyScope } from './asj-context.helper';
import { revalidateItem } from './asj-scan-intents.helper';
import { assertUnitMatches, planReceiptLines } from './asj-acquisition.helper';
import { decideReversal } from './asj-disposal.helper';
import { partitionByCurrency } from './asj-reports.helper';
import { requireActivatedClass } from './asj-class-activation.service';
import { createStoreTransactionAtomic } from '../assets-stores-transaction.helper';
import { AssetsStoresController } from '../assets-stores.controller';
import {
  ASSET_JOURNEY_OPERATION_KEY,
  AssetJourneyAdmissionGuard,
  isAssetJourneyOperationAdmitted,
} from './asj-admission.guard';
import { ACTOR, ASSET, OTHER_SCHOOL, SCHOOL, TENANT, makeFakePrisma } from './asj-test-fixtures.spec-helper';

const d = (v: string) => new Prisma.Decimal(v);

describe('FR-012 races and per-class invariants each have a test', () => {
  it('two-school direct-object probe: a foreign school answers 404', async () => {
    const prisma = makeFakePrisma();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    (resolveActorCapabilityOrganizationScope as jest.Mock).mockResolvedValue({
      tenantWide: false, organizationIds: [SCHOOL],
    });
    await expect(resolveJourneyScope(prisma as never, ACTOR, 'asset.report.view', OTHER_SCHOOL)).rejects.toMatchObject({
      status: 404,
    });
    await expect(resolveJourneyScope(prisma as never, ACTOR, 'asset.report.view', SCHOOL)).resolves.toEqual({
      tenantId: TENANT, organizationId: SCHOOL, actorId: ACTOR,
    });
  });

  it('two-tenant probe: the tenant comes from the caller profile, never the request', async () => {
    const prisma = makeFakePrisma();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-b' });
    (resolveActorCapabilityOrganizationScope as jest.Mock).mockResolvedValue({ tenantWide: true, organizationIds: [] });
    const scope = await resolveJourneyScope(prisma as never, ACTOR, 'asset.report.view', SCHOOL);
    expect(scope.tenantId).toBe('tenant-b');
  });

  it('a reused barcode/serial resolving to two assets is a conflict', () => {
    const a = { id: ASSET, custody_version: 1, status: 'in_use', barcode: 'X' };
    const item = { schemaVersion: 1, principalId: ACTOR, deviceId: 'd', deviceSequence: 1, identityHint: 'X',
      baseVersion: 1, quantity: '1', unit: 'pc', capturedAt: '2026-01-01T00:00:00Z' };
    expect(revalidateItem(item, [a, { ...a, id: 'b' }], true).reason).toBe('AMBIGUOUS_IDENTITY');
  });

  it('partial receipt and refused quantity never go negative', () => {
    expect(() =>
      planReceiptLines({ committed: d('5'), previouslyAccepted: d('0'), delivered: d('1'), refused: d('2'), excessPolicy: 'REFUSE' }),
    ).toThrow();
  });

  it('unit mixing is rejected', () => {
    expect(() => assertUnitMatches('kg', 'g')).toThrow(expect.objectContaining({ code: ErrorCode.ASSET_UNIT_MISMATCH }));
  });

  it('a restored DISPOSED row of a destroyed asset still cannot be reversed', () => {
    expect(
      decideReversal({ state: 'DISPOSED', method: 'DESTRUCTION', custodyRecoverable: true, custodyVerificationRef: 'restored' }),
    ).toEqual({ kind: 'FORWARD_CORRECTION_ONLY' });
  });

  it('multi-currency reports keep currencies apart', () => {
    const { partitions } = partitionByCurrency([
      { purchase_currency: 'KES', _count: { _all: 1 }, _sum: { purchase_price: d('1') } },
      { purchase_currency: 'UGX', _count: { _all: 1 }, _sum: { purchase_price: d('1') } },
    ]);
    expect(partitions).toHaveLength(2);
  });

  it('one activated class never releases another', async () => {
    const prisma = makeFakePrisma();
    prisma.asset_class_activation_inputs.findFirst.mockResolvedValue(null);
    await expect(
      requireActivatedClass(prisma as never, { tenant_id: TENANT, organization_id: SCHOOL }, 'class-b', 'assignment'),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_CLASS_INPUTS_MISSING });
    expect(prisma.asset_class_activation_inputs.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ asset_category_id: 'class-b' }) }),
    );
  });

  it('negative stock: concurrent issues serialised by FOR UPDATE never drive on-hand below zero', async () => {
    // Fake store with one row lock: each $transaction runs only after the
    // previous one committed, as FOR UPDATE forces in Postgres.
    const state = { onHand: 10, issued: 0 };
    let lock: Promise<unknown> = Promise.resolve();
    const tx = {
      $queryRaw: jest.fn(async (q: Prisma.Sql) => {
        if (q.sql.includes('FOR UPDATE')) return [{ id: 'item-1', current_quantity: state.onHand }];
        if (q.sql.includes('INSERT INTO public.store_transactions')) return [{ id: `txn-${state.issued}` }];
        return [];
      }),
      $executeRaw: jest.fn(async (q: Prisma.Sql) => {
        const qty = q.values[0] as number;
        state.onHand += q.sql.includes('current_quantity - ') ? -qty : qty;
        if (q.sql.includes('current_quantity - ')) state.issued += 1;
        return 1;
      }),
    };
    const prisma = {
      $transaction: (cb: (t: typeof tx) => Promise<unknown>) => {
        const run = lock.then(() => cb(tx));
        lock = run.catch(() => undefined);
        return run;
      },
    };
    const scope = { tenantWide: false, organizationIds: [SCHOOL] };
    const issue = () =>
      createStoreTransactionAtomic(prisma as never, TENANT, ACTOR, { item_id: 'item-1', type: 'stock_out', quantity: 6 }, scope);
    const results = await Promise.allSettled([issue(), issue()]);
    expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    const rejected = results.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect((rejected.reason as { getStatus(): number }).getStatus()).toBe(400);
    expect(state.onHand).toBe(4);
    expect(state.issued).toBe(1);
  });

  it('negative stock: the legacy movement route is disabled and the journey receipt refuses negative quantities', () => {
    const fn = AssetsStoresController.prototype.createTransaction;
    expect(Reflect.getMetadata(ASSET_JOURNEY_OPERATION_KEY, fn)).toBe('legacy.stores.transaction');
    expect(() =>
      new AssetJourneyAdmissionGuard(new Reflector()).canActivate({
        getHandler: () => fn,
        getClass: () => AssetsStoresController,
      } as never),
    ).toThrow(expect.objectContaining({ status: 404 }));
    for (const [delivered, refused] of [['-1', '0'], ['0', '0'], ['3', '-1'], ['3', '4']]) {
      expect(() =>
        planReceiptLines({ committed: d('5'), previouslyAccepted: d('0'), delivered: d(delivered), refused: d(refused), excessPolicy: 'REFUSE' }),
      ).toThrow(expect.objectContaining({ code: ErrorCode.VALIDATION_FIELD_INVALID }));
    }
  });

  // Lot expiry needs the Feature 59 lot/expiry stock ledger (stock_movements and
  // lots), which is not in this tree. Until it lands no lot-expiry operation
  // exists or is admitted, so the class is denied by default. When Feature 59
  // adds a lot model this test fails on purpose and must be replaced by the
  // real expiry race (expire vs concurrent issue of the same lot).
  it('lot expiry: no lot entity exists and the lot-expiry operation is denied by default', () => {
    const lotModels = Object.keys(Prisma.ModelName).filter((m) => /lot/i.test(m) && /stock|store|inventor/i.test(m));
    expect(lotModels).toEqual([]);
    expect(isAssetJourneyOperationAdmitted('stock.lot.expire')).toBe(false);
    expect(isAssetJourneyOperationAdmitted('stock.lot.issue')).toBe(false);
    const handler = () => undefined;
    Reflect.defineMetadata(ASSET_JOURNEY_OPERATION_KEY, 'stock.lot.expire', handler);
    expect(() =>
      new AssetJourneyAdmissionGuard(new Reflector()).canActivate({
        getHandler: () => handler,
        getClass: () => AssetsStoresController,
      } as never),
    ).toThrow(expect.objectContaining({ status: 404 }));
  });
});
