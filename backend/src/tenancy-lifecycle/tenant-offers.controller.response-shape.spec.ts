import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { CommercialOfferService } from './commercial-offer.service';
import { offerShapeDb } from './tenancy-lifecycle-shape.spec-helper';
import { TenantOffersController } from './tenant-offers.controller';
import { NOW, TENANT_A, TENANT_B, offerRow } from './testing/offer-db.fixture';

/** INV-CONTRACT-023: the tenant offer read publishes `TenantOfferView` in both branches. */
describe('INV-CONTRACT-023 tenant offers response matches its published DTO', () => {
  it('getOffers: available with a live offer, and unavailable', async () => {
    const db = offerShapeDb([
      offerRow(),
      offerRow({
        id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
        offer_key: 'trial-agreement',
        trial_days: 30,
        trial_conversion: 'none',
      }),
    ]);
    const service = new CommercialOfferService(db.prisma);
    const available = await service.offersForTenant(TENANT_A, NOW);
    const unavailable = await service.offersForTenant(TENANT_B, NOW);
    expect([available.status, unavailable.status]).toEqual([
      'available',
      'unavailable',
    ]);
    expect(
      [available, unavailable].flatMap((body) =>
        routeResponseMismatches(TenantOffersController, 'getOffers', body),
      ),
    ).toEqual([]);
  });
});
