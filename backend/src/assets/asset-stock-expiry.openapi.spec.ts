import 'reflect-metadata';
import { AssetStockLedgerController } from './asset-stock-ledger.controller';
import { AssetsStoresController } from './assets-stores.controller';

const API_RESPONSE = 'swagger/apiResponse';

/**
 * BP-BLUEPRINT-0764-001: every route whose write path runs
 * assertNotIssuingExpiredStock documents 422 STOCK.LOT.EXPIRED, so a client can
 * tell an expired-lot refusal from the other 422s.
 */
const ROUTES: [string, object, string][] = [
  [
    'POST /assets/stores/movements',
    AssetStockLedgerController.prototype,
    'appendMovement',
  ],
  [
    'POST /assets/stores/reservations',
    AssetStockLedgerController.prototype,
    'applyReservation',
  ],
  [
    'POST /assets/stores/transactions',
    AssetsStoresController.prototype,
    'createTransaction',
  ],
];

const documented422 = (proto: object, method: string): string => {
  const handler = (proto as Record<string, unknown>)[method] as object;
  const responses = (Reflect.getMetadata(API_RESPONSE, handler) ??
    {}) as Record<string, { description?: string }>;
  return responses['422']?.description ?? '';
};

describe('STOCK.LOT.EXPIRED is a documented 422 on every route that throws it', () => {
  it.each(ROUTES)('%s', (_route, proto, method) => {
    expect(documented422(proto, method).split(/,\s*/)).toContain(
      'STOCK.LOT.EXPIRED',
    );
  });

  it('the paired quarantine route documents its own lot refusals instead', () => {
    const codes = documented422(
      AssetStockLedgerController.prototype,
      'quarantineExpiredLot',
    ).split(/,\s*/);
    expect(codes).toEqual(
      expect.arrayContaining([
        'STOCK.LOT.NOT_EXPIRED',
        'STOCK.LOT.NOTHING_ON_HAND',
      ]),
    );
  });
});
