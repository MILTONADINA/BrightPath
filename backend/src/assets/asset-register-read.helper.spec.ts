import { Prisma } from '@prisma/client';
import {
  readAssetRegister,
  readCustodyHistory,
} from './asset-register-read.helper';

const ctx = { tenantId: 't1', leafIds: ['s1', 's2'] } as never;
const T0 = new Date('2026-01-01T00:00:00.000Z');

function fakeDb() {
  return {
    assets: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      findFirst: jest.fn(),
    },
    asset_ownership_transactions: { findMany: jest.fn().mockResolvedValue([]) },
    asset_custody_events: { findMany: jest.fn().mockResolvedValue([]) },
  };
}

function asset(id: string, extra: object = {}) {
  return {
    id,
    asset_code: `C-${id}`,
    asset_name: `Asset ${id}`,
    organization_id: 's1',
    legal_owner_organization_id: 's1',
    status: ' in_use ',
    purchase_price: new Prisma.Decimal('100.00'),
    purchase_currency: 'GHS',
    custody_version: 1,
    created_at: T0,
    asset_categories: null,
    ...extra,
  };
}

describe('readAssetRegister', () => {
  it('projects rows with the latest approved legal owner, state chip and unknown valuation', async () => {
    const db = fakeDb();
    db.assets.findMany.mockResolvedValue([
      asset('a1'),
      asset('a2', {
        status: null,
        purchase_price: null,
        purchase_currency: null,
        legal_owner_organization_id: null,
      }),
    ]);
    db.assets.count.mockResolvedValue(2);
    db.asset_ownership_transactions.findMany.mockResolvedValue([
      { asset_id: 'a1', to_organization_id: 's2' },
    ]);
    const out = await readAssetRegister(db as never, ctx, {});
    expect(
      db.asset_ownership_transactions.findMany.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: 't1',
      asset_id: { in: ['a1', 'a2'] },
    });
    expect(db.assets.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: 't1',
      organization_id: { in: ['s1', 's2'] },
    });
    expect(out.items[0]).toMatchObject({
      legal_owner_organization_id: 's2',
      state: 'IN_USE',
      class_code: null,
      purchase: { amount: '100', currency: 'GHS' },
      valuation_status: 'CLASS_NOT_ENABLED',
    });
    expect(out.items[1]).toMatchObject({
      legal_owner_organization_id: null,
      state: 'UNKNOWN',
      purchase: { amount: null, currency: null },
    });
    expect(out.completeness).toEqual({ returned: 2, total: 2 });
  });

  it('refuses a school outside the caller leaves before reading', async () => {
    const db = fakeDb();
    await expect(
      readAssetRegister(db as never, ctx, { organizationId: 's9' } as never),
    ).rejects.toMatchObject({
      code: 'ASSET.REGISTER.NOT_FOUND',
    });
    expect(db.assets.findMany).not.toHaveBeenCalled();
  });
});

describe('readCustodyHistory', () => {
  const event = (v: number) => ({
    id: `e${v}`,
    version_no: v,
    event_type: 'ASSIGNED',
    handover_id: null,
    organization_id: 's1',
    created_by: 'u1',
    created_at: T0,
  });

  it('pages events by version and resumes after the cursor version', async () => {
    const db = fakeDb();
    db.assets.findFirst.mockResolvedValue({
      id: 'a1',
      legal_owner_organization_id: 's1',
    });
    db.asset_custody_events.findMany.mockResolvedValue([event(1), event(2)]);
    const first = await readCustodyHistory(db as never, ctx, 'a1', {
      limit: 1,
    });
    expect(first.items).toEqual([
      expect.objectContaining({ id: 'e1', created_at: T0.toISOString() }),
    ]);
    expect(first.legal_owner_organization_id).toBe('s1');
    expect(first.next_cursor).not.toBeNull();

    db.asset_custody_events.findMany.mockResolvedValue([event(2)]);
    const second = await readCustodyHistory(db as never, ctx, 'a1', {
      limit: 1,
      cursor: first.next_cursor as string,
    });
    expect(db.asset_custody_events.findMany.mock.calls[1][0].where).toEqual({
      tenant_id: 't1',
      asset_id: 'a1',
      version_no: { gt: 1 },
    });
    expect(second.next_cursor).toBeNull();
  });

  it('answers not-found for an asset outside the caller leaves', async () => {
    const db = fakeDb();
    db.assets.findFirst.mockResolvedValue(null);
    await expect(
      readCustodyHistory(db as never, ctx, 'ax', {}),
    ).rejects.toMatchObject({
      code: 'ASSET.REGISTER.NOT_FOUND',
    });
    expect(db.asset_custody_events.findMany).not.toHaveBeenCalled();
  });
});
