import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { CommercialOfferController } from './commercial-offer.controller';
import { CommercialOfferService } from './commercial-offer.service';
import { offerShapeDb } from './tenancy-lifecycle-shape.spec-helper';
import {
  APPROVER,
  AUTHOR,
  NOW,
  TENANT_A,
  offerRow,
} from './testing/offer-db.fixture';
import type { TenancyLifecycleCreateOfferDto } from './dto/commercial-offer.dto';

/** INV-CONTRACT-023: the operator catalogue routes (create, list, approve) publish whole `commercial_offers` rows. */
const draft = (
  over: Partial<TenancyLifecycleCreateOfferDto> = {},
): TenancyLifecycleCreateOfferDto => ({
  offer_key: 'pilot-agreement',
  plan_code: 'pilot',
  eligible_tenant_id: TENANT_A,
  country_code: 'KE',
  currency: 'KES',
  price_amount: '1500.00',
  billing_period: 'month',
  tax_code: 'VAT',
  tax_rate: '0.1600',
  entitlements: { attendance: true },
  terms_ref: 'OWNER-COMMERCIAL-001#agreement-2',
  valid_from: '2026-11-01T00:00:00Z',
  valid_to: '2027-04-30T00:00:00Z',
  intent_id: 'draft-1',
  ...over,
});

describe('INV-CONTRACT-023 commercial offer responses match their published DTOs', () => {
  it('create: drafts with and without trial terms, and the replay', async () => {
    const db = offerShapeDb([offerRow()]);
    const service = new CommercialOfferService(db.prisma);
    const plain = await service.createDraft(AUTHOR, draft());
    const replay = await service.createDraft(AUTHOR, draft());
    const trial = await service.createDraft(
      AUTHOR,
      draft({ intent_id: 'draft-2', trial_days: 30, trial_conversion: 'none' }),
    );
    expect([plain.version, trial.version, replay.id]).toEqual([2, 3, plain.id]);
    expect(
      [plain, replay, trial].flatMap((body) =>
        routeResponseMismatches(CommercialOfferController, 'create', body),
      ),
    ).toEqual([]);
  });

  it('list: a page with a cursor and the last page', async () => {
    const rows = [
      offerRow(),
      offerRow({
        id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        version: 2,
        state: 'draft',
        price_amount: null,
        approved_by: null,
        approved_at: null,
        trial_days: 14,
        trial_conversion: 'none',
      }),
    ];
    const db = offerShapeDb();
    db.tx.commercial_offers.findMany
      .mockResolvedValueOnce(rows)
      .mockResolvedValueOnce(rows.slice(1));
    const service = new CommercialOfferService(db.prisma);
    const pages = [
      await service.listForOperator({ limit: 1 }),
      await service.listForOperator({ limit: 1, cursor: rows[0].id }),
    ];
    expect(pages.map((page) => page.next_cursor)).toEqual([rows[0].id, null]);
    expect(
      pages.flatMap((page) =>
        routeResponseMismatches(CommercialOfferController, 'list', page),
      ),
    ).toEqual([]);
  });

  it('approve: the approved row re-read after the CAS, and the replay', async () => {
    const pending = offerRow({
      state: 'draft',
      approved_by: null,
      approved_at: null,
    });
    const db = offerShapeDb([pending]);
    const service = new CommercialOfferService(db.prisma);
    const approved = await service.approve(APPROVER, pending.id, NOW);
    const replay = await service.approve(APPROVER, pending.id, NOW);
    expect([approved.state, approved.approved_by]).toEqual([
      'approved',
      APPROVER,
    ]);
    expect(replay).toEqual(approved);
    expect(
      [approved, replay].flatMap((body) =>
        routeResponseMismatches(CommercialOfferController, 'approve', body),
      ),
    ).toEqual([]);
  });
});
