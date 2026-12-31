import { Prisma } from '@prisma/client';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UnconfiguredCollectionEvidence } from './collection-evidence.port';
import { SubscriptionActivationService } from './subscription-activation.service';
import { offerShapeDb } from './tenancy-lifecycle-shape.spec-helper';
import { TenantSubscriptionTermsController } from './tenant-subscription-terms.controller';
import { TenantTrialService } from './tenant-trial.service';
import {
  AUTHOR,
  NOW,
  TENANT_A,
  offerRow,
  presented,
} from './testing/offer-db.fixture';

/** INV-CONTRACT-023: activation and trial start publish their whole created rows. */
const C = TenantSubscriptionTermsController;

describe('INV-CONTRACT-023 subscription terms responses match their published DTOs', () => {
  it('activate: active terms, pending-evidence terms and the replay', async () => {
    const free = offerRow();
    const activeDb = offerShapeDb([free]);
    const active = new SubscriptionActivationService(
      activeDb.prisma,
      new UnconfiguredCollectionEvidence(),
    );
    const first = await active.activate(TENANT_A, AUTHOR, presented(free), NOW);
    const replay = await active.activate(
      TENANT_A,
      AUTHOR,
      presented(free),
      NOW,
    );

    const charged = offerRow({ price_amount: new Prisma.Decimal('1500.00') });
    const pendingDb = offerShapeDb([charged]);
    const pending = await new SubscriptionActivationService(pendingDb.prisma, {
      verify: jest.fn().mockResolvedValue('indeterminate'),
      expectedMerchantRef: () => 'merchant-1',
    }).activate(
      TENANT_A,
      AUTHOR,
      { ...presented(charged), evidence_ref: 'collection-7' },
      NOW,
    );
    expect([
      first.state,
      replay.id,
      pending.state,
      pending.activated_at,
    ]).toEqual(['active', first.id, 'pending_evidence', null]);
    expect(
      [first, replay, pending].flatMap((body) =>
        routeResponseMismatches(C, 'activate', body),
      ),
    ).toEqual([]);
  });

  it('startTrial: first start and the replay', async () => {
    const offer = offerRow({ trial_days: 30, trial_conversion: 'none' });
    const db = offerShapeDb([offer]);
    const trials = new TenantTrialService(
      { requireOperatorAtEffect: async () => undefined },
      db.prisma,
    );
    const first = await trials.start(TENANT_A, AUTHOR, presented(offer), NOW);
    const replay = await trials.start(TENANT_A, AUTHOR, presented(offer), NOW);
    expect(replay.id).toBe(first.id);
    expect(
      [first, replay].flatMap((body) =>
        routeResponseMismatches(C, 'startTrial', body),
      ),
    ).toEqual([]);
  });
});
