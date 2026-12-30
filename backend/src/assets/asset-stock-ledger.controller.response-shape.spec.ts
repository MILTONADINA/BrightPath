import { Prisma } from '@prisma/client';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AssetStockLedgerController } from './asset-stock-ledger.controller';
import { AssetStockLedgerService } from './asset-stock-ledger.service';
import { stockReservationDigest } from './asset-stock-digest.helper';
import {
  AssetStockMovementDto,
  AssetStockReservationDto,
} from './dto/asset-stock-ledger.dto';
import {
  fakePrisma,
  modelRow,
  NOW,
  uuid,
} from './asset-response-shape.spec-helper';

jest.mock('./asset-capability.helper', () => ({
  resolveAssetCapability: jest.fn(),
}));
jest.mock('./asset-stock-item.helper', () => ({
  ...jest.requireActual<object>('./asset-stock-item.helper'),
  lockStockItem: jest.fn(),
}));
// The expiry rule has its own spec (asset-stock-expiry.helper.spec.ts).
jest.mock('./asset-stock-expiry.helper', () => ({
  assertNotIssuingExpiredStock: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./asset-stock-reconciliation.helper', () => ({
  ...jest.requireActual<object>('./asset-stock-reconciliation.helper'),
  refreshStockProjection: jest.fn(),
}));
jest.mock('./asset-stock-balance.helper', () => ({
  ...jest.requireActual<object>('./asset-stock-balance.helper'),
  stockBalance: jest.fn(),
}));

import { resolveAssetCapability } from './asset-capability.helper';
import { lockStockItem } from './asset-stock-item.helper';
import { stockBalance } from './asset-stock-balance.helper';

/** INV-CONTRACT-023: movement and reservation routes publish what their helpers return. */
const TENANT = uuid(1);
const KEEPER = uuid(2);
const SCHOOL = uuid(3);
const ITEM = uuid(4);
const dec = (v: string) => new Prisma.Decimal(v);

function service() {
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
  jest.mocked(stockBalance).mockResolvedValue({
    on_hand: dec('50'),
    in_transit: dec('0'),
    quarantined: dec('0'),
    committed: dec('0'),
    available: dec('50'),
  });
  const prisma = fakePrisma();
  return { prisma, svc: new AssetStockLedgerService(prisma as never) };
}

const check = (handler: string, value: unknown) =>
  expect(
    routeResponseMismatches(AssetStockLedgerController, handler, value),
  ).toEqual([]);

describe('INV-CONTRACT-023 stock ledger write responses match their published DTOs', () => {
  it.each([
    ['bare receipt', {}],
    [
      'receipt with lot, serial, expiry and refs',
      {
        lot: 'L-1',
        serial: 'S-1',
        expiry: '2027-03-01',
        source: 'GRN-7',
        destination: 'STORE-A',
      },
    ],
  ])('appendMovement (%s): first write and replay', async (_l, extra) => {
    const { prisma, svc } = service();
    const body = Object.assign(new AssetStockMovementDto(), {
      intent_id: uuid(5),
      itemId: ITEM,
      type: 'RECEIPT',
      quantity: '12',
      unit: 'each',
      reason: 'Delivery',
      ...extra,
    });
    const first = await svc.appendMovement(KEEPER, body);
    prisma.stock_movements.findFirst.mockResolvedValueOnce(first.movement);
    const replay = await svc.appendMovement(KEEPER, body);
    expect([first.replayed, replay.replayed]).toEqual([false, true]);
    check('appendMovement', first);
    check('appendMovement', replay);
  });

  it('applyReservation HOLD: first write and replay', async () => {
    const { prisma, svc } = service();
    const body = Object.assign(new AssetStockReservationDto(), {
      intent_id: uuid(6),
      action: 'HOLD',
      itemId: ITEM,
      quantity: '3',
      unit: 'each',
      reason: 'Exam hall',
    });
    const first = await svc.applyReservation(KEEPER, body);
    prisma.stock_reservations.findFirst.mockResolvedValueOnce(
      first.reservation,
    );
    const replay = await svc.applyReservation(KEEPER, body);
    expect([first.replayed, replay.replayed]).toEqual([false, true]);
    check('applyReservation', first);
    check('applyReservation', replay);
  });

  it.each(['RELEASE', 'CONSUME'] as const)(
    'applyReservation %s: resolved row and replay',
    async (action) => {
      const { prisma, svc } = service();
      const held = modelRow('stock_reservations', {
        id: uuid(7),
        tenant_id: TENANT,
        organization_id: SCHOOL,
        item_id: ITEM,
        quantity: dec('3'),
        unit: 'each',
        state: 'HELD',
        state_version: 1,
      });
      const resolved = modelRow('stock_reservations', {
        ...held,
        state: action === 'CONSUME' ? 'CONSUMED' : 'RELEASED',
        state_version: 2,
        resolution_intent_id: uuid(8),
        resolution_digest: 'digest',
        resolved_by: KEEPER,
        resolved_at: NOW,
        consumed_movement_id: action === 'CONSUME' ? uuid(9) : null,
      });
      prisma.stock_reservations.findFirst
        .mockResolvedValueOnce(held)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(resolved);
      const body = Object.assign(new AssetStockReservationDto(), {
        intent_id: uuid(8),
        action,
        reservationId: uuid(7),
        expectedStateVersion: 1,
      });
      const first = await svc.applyReservation(KEEPER, body);
      prisma.stock_reservations.findFirst
        .mockResolvedValueOnce(held)
        .mockResolvedValueOnce({
          ...resolved,
          resolution_digest: stockReservationDigest(body),
        });
      const replay = await svc.applyReservation(KEEPER, body);
      expect([first.replayed, replay.replayed]).toEqual([false, true]);
      check('applyReservation', first);
      check('applyReservation', replay);
    },
  );
});
