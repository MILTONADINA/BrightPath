import { Prisma } from '@prisma/client';
import { readAssetMaintenance } from './asset-maintenance-read.helper';
import { AssetMaintenanceService } from './asset-maintenance.service';
import * as modelHelper from './asset-stock-model.helper';

const ctx = { tenantId: 't1', leafIds: ['s1', 's2'] } as never;
const T0 = new Date('2026-01-01T00:00:00.000Z');

function request(id: string, minutes: number, completed = false) {
  return {
    id,
    title: `WO ${id}`,
    status: completed ? 'completed' : 'open',
    priority: 'high',
    work_order_version: 1,
    created_at: new Date(T0.getTime() + minutes * 60_000),
    completed_at: completed ? new Date('2026-02-01T00:00:00.000Z') : null,
  };
}

function completion(id: string, requestId: string, extra: object = {}) {
  return {
    id,
    maintenance_request_id: requestId,
    work_order_version: 1,
    performer_ref: 'tech-1',
    performed_at: T0,
    performed_local_date: T0,
    performed_local_time: '09:00',
    performed_timezone: 'Africa/Nairobi',
    findings: 'ok',
    findings_detail: null,
    cost_amount: null,
    cost_currency: null,
    finance_ref: null,
    inspection_ref: null,
    next_due_rule: null,
    accepted_by: 'u1',
    accepted_at: T0,
    supersedes_completion_id: null,
    created_at: T0,
    ...extra,
  };
}

function fakeDb(
  asset: object | null,
  requests: object[],
  completions: object[],
) {
  return {
    assets: { findFirst: jest.fn().mockResolvedValue(asset) },
    maintenance_requests: { findMany: jest.fn().mockResolvedValue(requests) },
    maintenance_completions: {
      findMany: jest.fn().mockResolvedValue(completions),
    },
  };
}

describe('readAssetMaintenance', () => {
  it('refuses an asset outside the tenant and school leaves without reading work orders', async () => {
    const db = fakeDb(null, [], []);
    await expect(
      readAssetMaintenance(db as never, ctx, 'a-other', {}),
    ).rejects.toMatchObject({ code: 'ASSET.REGISTER.NOT_FOUND' });
    expect(db.assets.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'a-other',
          tenant_id: 't1',
          organization_id: { in: ['s1', 's2'] },
        },
      }),
    );
    expect(db.maintenance_requests.findMany).not.toHaveBeenCalled();
  });

  it('returns an empty page without querying completions', async () => {
    const db = fakeDb({ id: 'a1', organization_id: 's1' }, [], []);
    const out = await readAssetMaintenance(db as never, ctx, 'a1', {});
    expect(out).toEqual({
      asset_id: 'a1',
      items: [],
      next_cursor: null,
      chains_complete: true,
    });
    expect(db.maintenance_completions.findMany).not.toHaveBeenCalled();
  });

  it('projects work orders with completion chains scoped to tenant and the asset school', async () => {
    const db = fakeDb(
      { id: 'a1', organization_id: 's2' },
      [request('r1', 0, true), request('r2', 1)],
      [
        completion('c1', 'r1'),
        completion('c2', 'r1', {
          supersedes_completion_id: 'c1',
          cost_amount: new Prisma.Decimal('12.50'),
          cost_currency: 'KES',
          findings_detail: { parts: [] },
        }),
      ],
    );
    const out = await readAssetMaintenance(db as never, ctx, 'a1', {
      limit: 5,
    });
    const where = db.maintenance_requests.findMany.mock.calls[0][0].where;
    expect(where).toEqual({
      tenant_id: 't1',
      organization_id: 's2',
      asset_id: 'a1',
    });
    const cWhere = db.maintenance_completions.findMany.mock.calls[0][0];
    expect(cWhere.where).toEqual({
      tenant_id: 't1',
      organization_id: 's2',
      maintenance_request_id: { in: ['r1', 'r2'] },
    });
    expect(cWhere.take).toBe(41);
    expect(out.chains_complete).toBe(true);
    expect(out.next_cursor).toBeNull();
    const [r1, r2] = out.items;
    expect(r1.completed_at).toBe('2026-02-01T00:00:00.000Z');
    expect(r2.completed_at).toBeNull();
    expect(r2.completions).toEqual([]);
    expect(r1.completions[0]).toMatchObject({
      id: 'c1',
      superseded_by_completion_id: 'c2',
      cost: { amount: null, currency: null },
      findings_detail: null,
      performed_local_date: '2026-01-01',
    });
    expect(r1.completions[1]).toMatchObject({
      id: 'c2',
      superseded_by_completion_id: null,
      cost: { amount: '12.5', currency: 'KES' },
      findings_detail: { parts: [] },
    });
  });

  it('emits a next cursor and flags incomplete chains past the completion bound', async () => {
    const many = Array.from({ length: 22 }, (_, i) =>
      completion(`c${i}`, 'r1'),
    );
    const db = fakeDb(
      { id: 'a1', organization_id: 's1' },
      [request('r1', 0), request('r2', 1)],
      many,
    );
    const out = await readAssetMaintenance(db as never, ctx, 'a1', {
      limit: 1,
    });
    expect(out.items).toHaveLength(1);
    expect(out.next_cursor).not.toBeNull();
    expect(out.chains_complete).toBe(false);
    expect(out.items[0].completions).toHaveLength(20);

    const db2 = fakeDb({ id: 'a1', organization_id: 's1' }, [], []);
    await readAssetMaintenance(db2 as never, ctx, 'a1', {
      cursor: out.next_cursor as string,
    });
    expect(
      db2.maintenance_requests.findMany.mock.calls[0][0].where,
    ).toHaveProperty('OR');
  });
});

describe('AssetMaintenanceService', () => {
  afterEach(() => jest.restoreAllMocks());

  it('resolves the leaf context for asset.maintenance.read before reading', async () => {
    const db = fakeDb({ id: 'a1', organization_id: 's1' }, [], []);
    const spy = jest
      .spyOn(modelHelper, 'resolveAssetLeafContext')
      .mockResolvedValue(ctx);
    const out = await new AssetMaintenanceService(db as never).maintenance(
      'u1',
      'a1',
      {},
    );
    expect(spy).toHaveBeenCalledWith(db, 'u1', 'asset.maintenance.read');
    expect(out.asset_id).toBe('a1');
  });

  it('propagates a capability refusal without touching the asset', async () => {
    const db = fakeDb(null, [], []);
    jest
      .spyOn(modelHelper, 'resolveAssetLeafContext')
      .mockRejectedValue(new Error('forbidden'));
    await expect(
      new AssetMaintenanceService(db as never).maintenance('u1', 'a1', {}),
    ).rejects.toThrow('forbidden');
    expect(db.assets.findFirst).not.toHaveBeenCalled();
  });
});
