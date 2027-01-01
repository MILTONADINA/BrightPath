import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TertiaryAdmissionController } from './tertiary-admission.controller';
import {
  SHAPE_NOW,
  admissionShapeWorld as setup,
} from './tertiary-admission-shape.spec-helper';
import { learnerId } from './programme-enrolment.spec-helper';
import { tertiaryClock } from './tertiary-db.helper';
import { SCHOOL } from './tertiary.spec-helper';

/**
 * INV-CONTRACT-023: the schema each admission route publishes is
 * exactly the object its service (with its real mapper) returns, on the
 * first write and on replay.
 */
describe('INV-CONTRACT-023 tertiary admission responses match their published DTOs', () => {
  beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(SHAPE_NOW));
  afterEach(() => jest.restoreAllMocks());

  it('submit: first write and replay', async () => {
    const s = setup();
    const first = await s.submit();
    const replay = await s.submit();
    expect(replay.replayed).toBe(true);
    for (const body of [first, replay]) {
      expect(
        routeResponseMismatches(TertiaryAdmissionController, 'submit', body),
      ).toEqual([]);
    }
  });

  it('packet: an unconflicted reviewer and a conflicted one (empty evidence)', async () => {
    const clear = setup();
    const clearCase = await clear.submit();
    const packet = await clear.admission.packet(clear.w.actor, clearCase.id, {
      organization_id: SCHOOL,
    });
    expect(packet.evidence).toHaveLength(1);
    const conflicted = setup(clear.w.ctx.actorId);
    const conflictedCase = await conflicted.submit();
    const banner = await conflicted.admission.packet(
      conflicted.w.actor,
      conflictedCase.id,
      { organization_id: SCHOOL },
    );
    expect(banner.reviewer_conflicted).toBe(true);
    for (const body of [packet, banner]) {
      expect(
        routeResponseMismatches(TertiaryAdmissionController, 'packet', body),
      ).toEqual([]);
    }
  });

  it('decide and respond: an offer (expiry set), a refusal (expiry null) and the offer response', async () => {
    const s = setup();
    const submitted = await s.submit();
    const offer = await s.decisions.record(s.w.actor, submitted.id, {
      organization_id: SCHOOL,
      base_version: 1,
      outcome: 'OFFER',
      reason: 'Meets the published criteria',
      criteria_version_id: s.programme.id,
      reviewed_evidence_ids: ['ev-1'],
      intent_id: 'intent-decision-1',
    });
    expect(offer.offer_expires_at).not.toBeNull();
    const response = await s.offers.respond(s.w.actor, offer.id, {
      organization_id: SCHOOL,
      response: 'ACCEPT',
      offer_version: 1,
      applicant_ref: learnerId(1),
      intent_id: 'intent-offer-accept-1',
    });
    const other = setup();
    const otherCase = await other.submit();
    const refusal = await other.decisions.record(other.w.actor, otherCase.id, {
      organization_id: SCHOOL,
      base_version: 1,
      outcome: 'REFUSE',
      reason: 'Does not meet the published criteria',
      criteria_version_id: other.programme.id,
      reviewed_evidence_ids: ['ev-1'],
      intent_id: 'intent-decision-2',
    });
    expect(refusal.offer_expires_at).toBeNull();
    for (const body of [offer, refusal]) {
      expect(
        routeResponseMismatches(TertiaryAdmissionController, 'decide', body),
      ).toEqual([]);
    }
    expect(
      routeResponseMismatches(TertiaryAdmissionController, 'respond', response),
    ).toEqual([]);
  });
});
