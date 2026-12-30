import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import {
  pinClock,
  restoreClock,
} from '../common/testing/fixed-clock.spec-helper';
import { AdmissionsOfferController } from './admissions-offer.controller';
import { AdmissionsOfferService } from './admissions-offer.service';
import {
  admissionsShapePrisma,
  admitAllScope,
  silentAudit,
} from './testing/admissions-shape.spec-helper';

const TENANT = '10000000-0000-4000-8000-0000000000e1';
const SCHOOL = '20000000-0000-4000-8000-0000000000e1';
const ACTOR = '50000000-0000-4000-8000-0000000000e1';
const DECISION = '60000000-0000-4000-8000-0000000000e1';
const APPLICATION = '30000000-0000-4000-8000-0000000000e1';

// The service compares the offer expiry with the clock: pin it, derive the expiry.
const NOW = new Date('2026-12-01T00:00:00.000Z');
const EXPIRES_AT = new Date(NOW.getTime() + 61 * 86_400_000);

const offerBody = (intent: string, base: number) => ({
  organization_id: SCHOOL,
  terms_version: 'terms-2026',
  base_offer_version: base,
  expires_at: EXPIRES_AT.toISOString(),
  local_deadline: EXPIRES_AT.toISOString().slice(0, 10),
  intent_id: intent,
});

/** INV-CONTRACT-023: the offer route publishes what the offer `toView` returns. */
describe('INV-CONTRACT-023 admissions offer response matches its published DTO', () => {
  beforeAll(() => pinClock(NOW));
  afterAll(restoreClock);

  it('issue: the first version, its replay and a superseding version', async () => {
    const prisma = admissionsShapePrisma({
      admission_decisions: [
        {
          id: DECISION,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          application_id: APPLICATION,
          outcome: 'ADMIT',
        },
      ],
      admission_applications: [
        {
          id: APPLICATION,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          state: 'DECIDED',
          version: 3,
        },
      ],
      admission_policy_versions: [
        {
          id: 'a0000000-0000-4000-8000-0000000000e1',
          tenant_id: TENANT,
          organization_id: SCHOOL,
          policy_kind: 'OFFER_TERMS',
          version: 1,
          terms_version: 'terms-2026',
        },
      ],
    });
    const service = new AdmissionsOfferService(
      prisma as never,
      silentAudit,
      admitAllScope,
    );
    const first = await service.issueOffer(
      TENANT,
      DECISION,
      offerBody('of-1', 0),
      ACTOR,
    );
    const replay = await service.issueOffer(
      TENANT,
      DECISION,
      offerBody('of-1', 0),
      ACTOR,
    );
    const second = await service.issueOffer(
      TENANT,
      DECISION,
      offerBody('of-2', 1),
      ACTOR,
    );
    expect(second.offer_version).toBe(2);
    for (const body of [first, replay, second]) {
      expect(
        routeResponseMismatches(AdmissionsOfferController, 'issueOffer', body),
      ).toEqual([]);
    }
  });
});
