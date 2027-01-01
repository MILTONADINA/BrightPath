import {
  learnerId,
  seedLearner,
  seedProgramme,
} from './programme-enrolment.spec-helper';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { tertiaryClock } from './tertiary-db.helper';
import { TertiaryEnrolmentController } from './tertiary-enrolment.controller';
import { TertiaryEnrolmentService } from './tertiary-enrolment.service';
import { TertiaryIdentifierService } from './tertiary-identifier.service';
import type { TertiaryPolicyKind } from './tertiary-policy.helper';
import { shapeWorld } from './tertiary-shape.spec-helper';
import { ACTOR, SCHOOL, TENANT } from './tertiary.spec-helper';

/** INV-CONTRACT-023: enrolment commit and identifier allocation publish what their services return. */
const NOW = new Date('2026-06-15T10:00:00Z');
const WITH_FORMAT: TertiaryPolicyKind[] = [
  'programme',
  'fee',
  'accommodation',
  'admission_number_format',
];

function enrolmentWorld(policies: TertiaryPolicyKind[] = WITH_FORMAT) {
  const w = shapeWorld();
  w.seedPolicies(policies);
  const offering = seedProgramme(w);
  const identifiers = new TertiaryIdentifierService(w.prisma, w.audit as never);
  const enrolments = new TertiaryEnrolmentService(
    w.prisma,
    w.audit as never,
    identifiers,
  );
  const caseId = w.db.seed('tertiary_admission_cases', {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    offering_id: offering.id,
    applicant_ref: seedLearner(w, 1),
    applicant_user_id: null,
    declared_conflict_user_ids: [],
    status: 'OFFER_ACCEPTED',
    version: 3,
    evidence_status: 'VALID',
    evidence: [],
    submitted_by: ACTOR,
    intent_id: 'intent-case-1',
  }).id as string;
  const enrol = () =>
    enrolments.enrol(w.actor, {
      organization_id: SCHOOL,
      case_id: caseId,
      learner_ref: learnerId(1),
      intent_id: 'intent-enrol-1',
    });
  const allocate = (enrolmentId: string) =>
    identifiers.allocateFor(w.actor, enrolmentId, {
      organization_id: SCHOOL,
      intent_id: 'intent-identifier-1',
    });
  return { w, enrol, allocate };
}

describe('INV-CONTRACT-023 tertiary enrolment responses match their published DTOs', () => {
  beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW));
  afterEach(() => jest.restoreAllMocks());

  it('enrol: with an allocated number, its replay, and with the number pending (null)', async () => {
    const s = enrolmentWorld();
    const first = await s.enrol();
    const replay = await s.enrol();
    expect(first.admission_number).not.toBeNull();
    const pending = await enrolmentWorld([
      'programme',
      'fee',
      'accommodation',
    ]).enrol();
    expect(pending.admission_number).toBeNull();
    for (const body of [first, replay, pending]) {
      expect(
        routeResponseMismatches(TertiaryEnrolmentController, 'enrol', body),
      ).toEqual([]);
    }
  });

  it('allocate: a fresh allocation after the format is published, and its replay', async () => {
    const s = enrolmentWorld(['programme', 'fee', 'accommodation']);
    const pending = await s.enrol();
    expect(pending.identifier_pending).toBe(true);
    s.w.seedPolicy('admission_number_format');
    const fresh = await s.allocate(pending.id);
    const replay = await s.allocate(pending.id);
    expect([fresh.replayed, replay.replayed]).toEqual([false, true]);
    for (const body of [fresh, replay]) {
      expect(
        routeResponseMismatches(TertiaryEnrolmentController, 'allocate', body),
      ).toEqual([]);
    }
  });
});
