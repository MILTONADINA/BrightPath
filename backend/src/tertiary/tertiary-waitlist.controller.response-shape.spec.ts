import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { tertiaryClock } from './tertiary-db.helper';
import { shapeWorld } from './tertiary-shape.spec-helper';
import { TertiaryWaitlistReleaseService } from './tertiary-waitlist-release.service';
import { TertiaryWaitlistResponseService } from './tertiary-waitlist-response.service';
import { TertiaryWaitlistController } from './tertiary-waitlist.controller';
import { TertiaryWaitlistService } from './tertiary-waitlist.service';
import { ACTOR, SCHOOL, TENANT } from './tertiary.spec-helper';

/** INV-CONTRACT-023: waitlist join, release and response publish what their services return. */
const NOW = new Date('2026-06-15T10:00:00Z');

async function waitlistWorld() {
  const w = shapeWorld();
  w.seedPolicies(['waitlist', 'programme']);
  const offering = w.seedOffering();
  const args = [w.prisma, w.audit as never] as const;
  const caseRow = w.db.seed('tertiary_admission_cases', {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    offering_id: offering.id,
    applicant_ref: 'applicant-1',
    applicant_user_id: null,
    declared_conflict_user_ids: [],
    status: 'WAITLISTED',
    version: 2,
    evidence: [],
    evidence_status: 'VALID',
    submitted_by: ACTOR,
    intent_id: 'intent-case-1',
  });
  const waitlist = new TertiaryWaitlistService(...args);
  const join = () =>
    waitlist.join(w.actor, offering.id, {
      organization_id: SCHOOL,
      case_id: caseRow.id as string,
      intent_id: 'intent-join-1',
    });
  const releases = new TertiaryWaitlistReleaseService(...args);
  const release = (n: number) =>
    releases.release(w.actor, offering.id, {
      organization_id: SCHOOL,
      release_ref: 'place-1',
      intent_id: `intent-release-${n}`,
    });
  const responses = new TertiaryWaitlistResponseService(...args);
  const respond = (offerId: string) =>
    responses.respond(w.actor, offerId, {
      organization_id: SCHOOL,
      response: 'ACCEPT',
      applicant_ref: 'applicant-1',
      intent_id: 'intent-wl-accept-1',
    });
  return { join, release, respond };
}

describe('INV-CONTRACT-023 tertiary waitlist responses match their published DTOs', () => {
  beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW));
  afterEach(() => jest.restoreAllMocks());

  it('join: first write and replay', async () => {
    const s = await waitlistWorld();
    const first = await s.join();
    const replay = await s.join();
    expect(replay.replayed).toBe(true);
    for (const body of [first, replay]) {
      expect(
        routeResponseMismatches(TertiaryWaitlistController, 'join', body),
      ).toEqual([]);
    }
  });

  it('release and respond: an issued offer, the same place again, its replay and the response', async () => {
    const s = await waitlistWorld();
    await s.join();
    const issued = await s.release(1);
    const current = await s.release(2);
    const replay = await s.release(1);
    expect([issued.issued, current.issued, replay.replayed]).toEqual([
      true,
      false,
      true,
    ]);
    for (const body of [issued, current, replay]) {
      expect(
        routeResponseMismatches(TertiaryWaitlistController, 'release', body),
      ).toEqual([]);
    }
    const accepted = await s.respond(issued.offer.id);
    const again = await s.respond(issued.offer.id);
    expect(again.replayed).toBe(true);
    for (const body of [accepted, again]) {
      expect(
        routeResponseMismatches(TertiaryWaitlistController, 'respond', body),
      ).toEqual([]);
    }
  });
});
