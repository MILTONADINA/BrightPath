import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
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

const offerBody = (intent: string, base: number) => ({
  organization_id: SCHOOL,
  terms_version: 'terms-2026',
  base_offer_version: base,
  expires_at: '2027-01-31T23:59:00.000Z',
  local_deadline: '2027-01-31',
  intent_id: intent,
});

/** INV-CONTRACT-023: the offer route publishes what the offer `toView` returns. */
describe('INV-CONTRACT-023 admissions offer response matches its published DTO', () => {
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
