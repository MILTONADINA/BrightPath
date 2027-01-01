import {
  learnerId,
  seedLearner,
  seedProgramme,
} from './programme-enrolment.spec-helper';
import { createHash } from 'node:crypto';
import { ErrorCode } from '../common/errors/error-codes';
import { TertiaryAdmissionDecisionService } from './tertiary-admission-decision.service';
import { TertiaryAdmissionService } from './tertiary-admission.service';
import { TertiaryEquivalencyService } from './tertiary-equivalency.service';
import { TertiaryOfferResponseService } from './tertiary-offer-response.service';
import { TertiaryEnrolmentService } from './tertiary-enrolment.service';
import { TertiaryIdentifierService } from './tertiary-identifier.service';
import { TertiaryProgrammeService } from './tertiary-programme.service';
import { TertiaryWaitlistReleaseService } from './tertiary-waitlist-release.service';
import { TertiaryWaitlistResponseService } from './tertiary-waitlist-response.service';
import { TertiaryWaitlistService } from './tertiary-waitlist.service';
import { tertiaryClock } from './tertiary-db.helper';
import { requireTransitionPolicies } from './tertiary-policy-store.helper';
import {
  TERTIARY_STANDALONE_IDS,
  TERTIARY_TRANSITIONS,
  validateReconciliationCoverage,
  type TertiaryPolicyKind,
  type TertiaryTransition,
} from './tertiary-policy.helper';
import {
  ACTOR,
  REVIEWER,
  SCHOOL,
  SIBLING_SCHOOL,
  TENANT,
  makeWorld,
} from './tertiary.spec-helper';

/**
 * Feature 84 row proofs FR-001 .. FR-007. Every case drives the real tertiary
 * services against the in-memory tertiary database; only the DB boundary is
 * faked and the clock is pinned.
 */
const NOW = new Date('2026-06-15T10:00:00Z');
const hash = (s: string) => createHash('sha256').update(s).digest('hex');
const CERT = hash('certificate-bytes');
const code = (c: ErrorCode) => ({ response: { code: c } });

beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW));
afterEach(() => jest.restoreAllMocks());

async function admissionSetup(
  caseOver: {
    applicant_user_id?: string;
    declared_conflict_user_ids?: string[];
  } = {},
) {
  const w = makeWorld();
  const programme = w.seedPolicy('programme');
  w.seedPolicy('qualification');
  const offering = w.seedOffering();
  const args = [w.prisma, w.audit as never] as const;
  const admission = new TertiaryAdmissionService(...args);
  const decisions = new TertiaryAdmissionDecisionService(...args);
  const offers = new TertiaryOfferResponseService(...args);
  const equivalency = new TertiaryEquivalencyService(...args);
  seedLearner(w, 1);
  const submitted = await admission.submit(w.actor, {
    organization_id: SCHOOL,
    offering_id: offering.id,
    applicant_ref: learnerId(1),
    ...caseOver,
    evidence: [
      {
        evidence_id: 'ev-1',
        kind: 'certificate',
        sha256: CERT,
        fields: {
          credential_type: 'certificate',
          issuer: 'Board',
          national_id: 'SECRET-ID',
          health_note: 'private',
        },
      },
    ],
    intent_id: 'intent-app-submit-1',
  });
  const decide = (over: Record<string, unknown> = {}) =>
    decisions.record(w.actor, submitted.id, {
      organization_id: SCHOOL,
      base_version: 1,
      outcome: 'OFFER',
      reason: 'Meets the published criteria',
      criteria_version_id: programme.id,
      reviewed_evidence_ids: ['ev-1'],
      intent_id: 'intent-decision-1',
      ...over,
    } as never);
  const decideEquivalency = (over: Record<string, unknown> = {}) =>
    equivalency.decide(w.actor, {
      organization_id: SCHOOL,
      case_id: submitted.id,
      credential_hash: CERT,
      credential_state: 'VERIFIED',
      criteria_version_id: programme.id,
      outcome: 'EQUIVALENT',
      safe_reason: 'Meets the programme criteria',
      intent_id: 'intent-equivalency-1',
      ...over,
    } as never);
  return {
    w,
    programme,
    admission,
    offers,
    submitted,
    decide,
    decideEquivalency,
  };
}

function enrolmentSetup(policies: TertiaryPolicyKind[]) {
  const w = makeWorld();
  w.seedPolicies(policies);
  const offering = seedProgramme(w);
  const identifiers = new TertiaryIdentifierService(w.prisma, w.audit as never);
  const enrolments = new TertiaryEnrolmentService(
    w.prisma,
    w.audit as never,
    identifiers,
  );
  const seedCase = (n: number, status = 'OFFER_ACCEPTED') =>
    w.db.seed('tertiary_admission_cases', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      offering_id: offering.id,
      applicant_ref: seedLearner(w, n),
      applicant_user_id: null,
      declared_conflict_user_ids: [],
      status,
      version: 3,
      evidence_status: 'VALID',
      evidence: [
        {
          evidence_id: 'e',
          kind: 'k',
          sha256: 'a'.repeat(64),
          fields: { nationality: 'KE', department: 'LAW' },
        },
      ],
      submitted_by: ACTOR,
      intent_id: `intent-case-${n}`,
    }).id as string;
  const enrol = (caseId: string, n: number) =>
    enrolments.enrol(w.actor, {
      organization_id: SCHOOL,
      case_id: caseId,
      learner_ref: learnerId(n),
      intent_id: `intent-enrol-${n}`,
    });
  return { w, identifiers, enrolments, seedCase, enrol };
}

describe('Feature 84 admission rows', () => {
  it('BP-BLUEPRINT-0544-001 FR-001: a missing or stale policy refuses each dependent transition naming it, and dropping a standalone id fails coverage', async () => {
    expect(validateReconciliationCoverage(['BP-BLUEPRINT-0544-001'])).toEqual({
      ok: false,
      missing: Object.values(TERTIARY_STANDALONE_IDS),
    });
    expect(
      validateReconciliationCoverage([
        'BP-BLUEPRINT-0544-001',
        ...Object.values(TERTIARY_STANDALONE_IDS),
      ]),
    ).toEqual({ ok: true, missing: [] });
    const dependent: Array<[TertiaryPolicyKind, TertiaryTransition]> = [
      ['qualification', 'admission.review'],
      ['programme', 'enrolment.commit'],
      ['grading', 'award.classify'],
      ['award', 'award.record'],
      ['fee', 'enrolment.commit'],
      ['accommodation', 'enrolment.commit'],
      ['examination', 'progression.standing'],
    ];
    for (const [omitted, transition] of dependent) {
      const w = makeWorld();
      w.seedPolicies(
        (
          TERTIARY_TRANSITIONS[transition] as readonly TertiaryPolicyKind[]
        ).filter((k) => k !== omitted),
      );
      const deps = { prisma: w.prisma, audit: w.audit };
      await expect(
        requireTransitionPolicies(deps, w.ctx, transition),
      ).rejects.toMatchObject({
        response: {
          code: ErrorCode.TERTIARY_POLICY_MISSING,
          details: { policy: omitted, transition },
        },
      });
      w.seedPolicy(omitted);
      await expect(
        requireTransitionPolicies(deps, w.ctx, transition, {
          [omitted]: 'superseded-version-id',
        }),
      ).rejects.toMatchObject({
        response: {
          code: ErrorCode.TERTIARY_POLICY_STALE,
          details: { policy: omitted },
        },
      });
      await expect(
        requireTransitionPolicies(deps, w.ctx, transition),
      ).resolves.toHaveProperty(omitted);
    }
    // Through a real transition: enrolment without the fee policy writes nothing.
    const s = enrolmentSetup([
      'programme',
      'accommodation',
      'admission_number_format',
    ]);
    await expect(s.enrol(s.seedCase(1), 1)).rejects.toMatchObject({
      response: {
        code: ErrorCode.TERTIARY_POLICY_MISSING,
        details: { policy: 'fee' },
      },
    });
    expect(s.w.db.rows('tertiary_enrolments')).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0546-001 FR-002: the reviewer packet omits unauthorised fields, a conflicted reviewer is refused and no opaque score decides', async () => {
    const s = await admissionSetup();
    const packet = await s.admission.packet(s.w.actor, s.submitted.id, {
      organization_id: SCHOOL,
    });
    expect(Object.keys(packet.evidence[0].fields).sort()).toEqual([
      'credential_type',
      'issuer',
    ]);
    expect(JSON.stringify(packet)).not.toContain('SECRET-ID');
    expect(JSON.stringify(packet)).not.toContain('private');
    await expect(
      s.decide({ reviewed_evidence_ids: [], assessment_score: 87654 }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_SCORE_ONLY_REFUSED));
    expect(s.w.db.rows('tertiary_admission_decisions')).toHaveLength(0);

    const conflicted = await admissionSetup({ applicant_user_id: ACTOR });
    expect(
      await conflicted.admission.packet(
        conflicted.w.actor,
        conflicted.submitted.id,
        {
          organization_id: SCHOOL,
        },
      ),
    ).toMatchObject({ reviewer_conflicted: true, evidence: [] });
    await expect(conflicted.decide()).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_CONFLICT_OF_INTEREST),
    );
    expect(conflicted.w.db.rows('tertiary_admission_decisions')).toHaveLength(
      0,
    );
    const relative = await admissionSetup({
      declared_conflict_user_ids: [ACTOR],
    });
    await expect(relative.decide()).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_CONFLICT_OF_INTEREST),
    );
    expect(REVIEWER).not.toBe(ACTOR);
  });

  it('BP-BLUEPRINT-0546-001 FR-003: a valid decision keeps reason, notice, expiry and appeal; invalid evidence yields a reasoned request-for-evidence; the offer response replays without enrolment', async () => {
    const s = await admissionSetup();
    const offer = await s.decide();
    expect(offer).toMatchObject({ outcome: 'OFFER', replayed: false });
    expect(offer.notice_ref).toMatch(/^notice-/);
    expect(offer.appeal_until).toBe('2026-06-28T10:00:00.000Z');
    expect(offer.offer_expires_at).toBe('2026-06-26T10:00:00.000Z');
    expect(s.w.db.rows('tertiary_admission_decisions')[0].reason).toBe(
      'Meets the published criteria',
    );
    const respond = (over: Record<string, unknown> = {}) =>
      s.offers.respond(s.w.actor, offer.id, {
        organization_id: SCHOOL,
        response: 'ACCEPT',
        offer_version: 1,
        applicant_ref: learnerId(1),
        intent_id: 'intent-offer-accept-1',
        ...over,
      } as never);
    // A stale offer version is refused while the offer is still open.
    await expect(
      respond({ offer_version: 9, intent_id: 'i-2' }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_STATE_CONFLICT));
    expect(s.w.db.rows('tertiary_offer_responses')).toHaveLength(0);
    const first = await respond();
    expect(s.w.db.rows('tertiary_admission_cases')[0].status).toBe(
      'OFFER_ACCEPTED',
    );
    expect(await respond()).toMatchObject({ id: first.id, replayed: true });
    expect(s.w.db.rows('tertiary_offer_responses')).toHaveLength(1);
    expect(s.w.db.rows('tertiary_enrolments')).toHaveLength(0);

    // DECLINE and REQUEST_CORRECTION move the case without enrolling anybody.
    const declining = await admissionSetup();
    const declineOffer = await declining.decide();
    const declined = await declining.offers.respond(
      declining.w.actor,
      declineOffer.id,
      {
        organization_id: SCHOOL,
        response: 'DECLINE',
        offer_version: 1,
        applicant_ref: learnerId(1),
        intent_id: 'intent-offer-decline-1',
      } as never,
    );
    expect(declined).toMatchObject({ response: 'DECLINE', replayed: false });
    expect(declining.w.db.rows('tertiary_admission_cases')[0].status).toBe(
      'OFFER_DECLINED',
    );
    expect(declining.w.db.rows('tertiary_enrolments')).toHaveLength(0);
    const correcting = await admissionSetup();
    const correctOffer = await correcting.decide();
    const correction = await correcting.offers.respond(
      correcting.w.actor,
      correctOffer.id,
      {
        organization_id: SCHOOL,
        response: 'REQUEST_CORRECTION',
        offer_version: 1,
        applicant_ref: learnerId(1),
        intent_id: 'intent-offer-correct-1',
      } as never,
    );
    expect(correction).toMatchObject({
      response: 'REQUEST_CORRECTION',
      replayed: false,
    });
    expect(correcting.w.db.rows('tertiary_admission_cases')[0].status).toBe(
      'UNDER_REVIEW',
    );
    expect(correcting.w.db.rows('tertiary_enrolments')).toHaveLength(0);

    const bad = await admissionSetup();
    bad.w.db.rows('tertiary_admission_cases')[0].evidence_status =
      'INVALIDATED';
    const refused = await bad.decide();
    expect(refused.outcome).toBe('REQUEST_EVIDENCE');
    expect(bad.w.db.rows('tertiary_admission_decisions')[0].reason).toContain(
      'Requested outcome OFFER refused',
    );
    expect(bad.w.db.rows('tertiary_admission_cases')[0].status).toBe(
      'EVIDENCE_REQUESTED',
    );
  });

  it('BP-BLUEPRINT-0546-EQUIVALENCY-001 FR-004: stale, disputed or substituted evidence is refused, and a correction appends a version and invalidates dependent evidence', async () => {
    const s = await admissionSetup();
    for (const state of ['STALE', 'DISPUTED', 'SUBSTITUTED']) {
      await expect(
        s.decideEquivalency({ credential_state: state }),
      ).rejects.toMatchObject(code(ErrorCode.TERTIARY_EVIDENCE_INVALID));
    }
    await expect(
      s.decideEquivalency({ credential_hash: hash('another-file') }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_EVIDENCE_INVALID));
    expect(s.w.db.rows('tertiary_equivalency_decisions')).toHaveLength(0);
    const first = await s.decideEquivalency();
    expect(first).toMatchObject({ outcome: 'EQUIVALENT', version_no: 1 });
    expect(s.w.db.rows('tertiary_admission_cases')[0].evidence_status).toBe(
      'VALID',
    );
    const corrected = await s.decideEquivalency({
      outcome: 'REFUSED',
      credential_state: 'DISPUTED',
      safe_reason: 'Issuer disputes it',
      supersedes_id: first.id,
      intent_id: 'intent-equivalency-2',
    });
    expect(corrected).toMatchObject({ version_no: 2, supersedes_id: first.id });
    expect(s.w.db.rows('tertiary_equivalency_decisions')).toHaveLength(2);
    expect(s.w.db.rows('tertiary_admission_cases')[0].evidence_status).toBe(
      'INVALIDATED',
    );
    expect((await s.decide()).outcome).toBe('REQUEST_EVIDENCE');
  });

  it('BP-BLUEPRINT-0546-INQUIRY-001 FR-005: only a published, current, right-audience offering is readable, with minimum fields and no membership created', async () => {
    const w = makeWorld();
    const service = new TertiaryProgrammeService(w.prisma, w.audit as never);
    const live = w.seedOffering({ audience: 'cohort-a', title: 'Live' });
    w.seedOffering({ audience: 'cohort-a', status: 'withdrawn' });
    w.seedOffering({
      audience: 'cohort-a',
      published_to: new Date('2026-06-01T00:00:00Z'),
    });
    w.seedOffering({
      audience: 'cohort-a',
      published_from: new Date('2026-07-01T00:00:00Z'),
    });
    w.seedOffering({ audience: 'cohort-b' });
    w.db.seed('tertiary_programme_offerings', {
      tenant_id: TENANT,
      organization_id: SIBLING_SCHOOL,
      programme_ref: 'X',
      title: 'Sibling',
      audience: 'cohort-a',
      status: 'published',
      published_from: new Date('2026-01-01T00:00:00Z'),
      published_to: null,
      published_by: ACTOR,
      intent_id: 'intent-sibling',
    });
    const auditBefore = w.db.auditCalls.length;
    const page = await service.inquire(w.actor, {
      organization_id: SCHOOL,
      audience: 'cohort-a',
    });
    expect(page.data.map((o) => o.id)).toEqual([live.id]);
    expect(Object.keys(page.data[0]).sort()).toEqual([
      'id',
      'programme_ref',
      'published_from',
      'published_to',
      'title',
    ]);
    expect(
      (
        await service.inquire(w.actor, {
          organization_id: SCHOOL,
          audience: 'cohort-z',
        })
      ).data,
    ).toEqual([]);
    expect(w.db.rows('tertiary_admission_cases')).toHaveLength(0);
    expect(w.db.rows('tertiary_enrolments')).toHaveLength(0);
    expect(w.db.auditCalls.length).toBe(auditBefore);
  });

  it('BP-BLUEPRINT-0546-WAITLIST-001 FR-006: 50 workers releasing one place issue exactly one bounded offer; a lost response replays and an expired one erases no position', async () => {
    const w = makeWorld();
    w.seedPolicies(['waitlist', 'programme']);
    const offering = w.seedOffering();
    const args = [w.prisma, w.audit as never] as const;
    const waitlist = new TertiaryWaitlistService(...args);
    const release = new TertiaryWaitlistReleaseService(...args);
    const responses = new TertiaryWaitlistResponseService(...args);
    for (let i = 1; i <= 3; i++) {
      const row = w.db.seed('tertiary_admission_cases', {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        offering_id: offering.id,
        applicant_ref: `applicant-${i}`,
        applicant_user_id: null,
        declared_conflict_user_ids: [],
        status: 'WAITLISTED',
        version: 2,
        evidence: [],
        evidence_status: 'VALID',
        submitted_by: ACTOR,
        intent_id: `intent-case-${i}`,
      });
      await waitlist.join(w.actor, offering.id, {
        organization_id: SCHOOL,
        case_id: row.id as string,
        intent_id: `intent-join-${i}`,
      });
    }
    const releasePlace = (n: number) =>
      release.release(w.actor, offering.id, {
        organization_id: SCHOOL,
        release_ref: 'place-1',
        intent_id: `intent-release-${n}`,
      });
    const results = await Promise.all(
      Array.from({ length: 50 }, (_, n) => releasePlace(n)),
    );
    expect(results.filter((r) => r.issued)).toHaveLength(1);
    const offers = w.db.rows('tertiary_admission_waitlist_offers');
    expect(offers.filter((o) => o.state === 'CURRENT')).toHaveLength(1);
    const positions = () =>
      w.db
        .rows('tertiary_admission_waitlist_positions')
        .map((p) => [p.priority_rank, p.state]);
    expect(positions()).toEqual([
      [1, 'OFFERED'],
      [2, 'WAITING'],
      [3, 'WAITING'],
    ]);
    const offer = results.find((r) => r.issued)!.offer;
    expect(offer.expires_at).toBe('2026-06-15T11:30:00.000Z');
    const respond = () =>
      responses.respond(w.actor, offer.id, {
        organization_id: SCHOOL,
        response: 'ACCEPT',
        applicant_ref: 'applicant-1',
        intent_id: 'intent-wl-accept-1',
      } as never);
    expect(await respond()).toMatchObject({ replayed: false });
    expect(await respond()).toMatchObject({ replayed: true });
    expect(w.db.rows('tertiary_enrolments')).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0546-WAITLIST-001 FR-006: an expired response is refused, enrols nobody and leaves every position waiting', async () => {
    const w = makeWorld();
    w.seedPolicies(['waitlist', 'programme']);
    const offering = w.seedOffering();
    const args = [w.prisma, w.audit as never] as const;
    const waitlist = new TertiaryWaitlistService(...args);
    const release = new TertiaryWaitlistReleaseService(...args);
    const responses = new TertiaryWaitlistResponseService(...args);
    for (let i = 1; i <= 2; i++) {
      const row = w.db.seed('tertiary_admission_cases', {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        offering_id: offering.id,
        applicant_ref: `applicant-${i}`,
        applicant_user_id: null,
        declared_conflict_user_ids: [],
        status: 'WAITLISTED',
        version: 2,
        evidence: [],
        evidence_status: 'VALID',
        submitted_by: ACTOR,
        intent_id: `intent-case-${i}`,
      });
      await waitlist.join(w.actor, offering.id, {
        organization_id: SCHOOL,
        case_id: row.id as string,
        intent_id: `intent-join-${i}`,
      });
    }
    const { offer } = await release.release(w.actor, offering.id, {
      organization_id: SCHOOL,
      release_ref: 'place-1',
      intent_id: 'intent-release-1',
    });
    jest
      .spyOn(tertiaryClock, 'now')
      .mockReturnValue(new Date('2026-06-15T11:30:00Z'));
    await expect(
      responses.respond(w.actor, offer.id, {
        organization_id: SCHOOL,
        response: 'ACCEPT',
        applicant_ref: 'applicant-1',
        intent_id: 'intent-wl-accept-1',
      } as never),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_OFFER_EXPIRED));
    expect(
      w.db.rows('tertiary_admission_waitlist_positions').map((p) => p.state),
    ).toEqual(['WAITING', 'WAITING']);
    expect(w.db.rows('tertiary_enrolments')).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0547-001 FR-007: the identifier is allocated only after enrolment commits, replays unchanged, encodes no attribute and a client-supplied number is ignored', async () => {
    const s = enrolmentSetup([
      'programme',
      'fee',
      'accommodation',
      'admission_number_format',
    ]);
    await expect(
      s.identifiers.allocateFor(
        s.w.actor,
        '99999999-9999-4999-8999-999999999999',
        { organization_id: SCHOOL, intent_id: 'intent-alloc-0' },
      ),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_ENROLMENT_NOT_COMMITTED));
    expect(s.w.db.rows('tertiary_admission_identifiers')).toHaveLength(0);
    // An enrolment that exists but has NOT committed gets no number.
    const pending = s.w.db.seed('tertiary_enrolments', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      case_id: '88888888-8888-4888-8888-888888888888',
      learner_ref: 'learner-pending',
      state: 'PENDING',
      enrolled_by: ACTOR,
      intent_id: 'intent-enrol-pending',
    });
    await expect(
      s.identifiers.allocateFor(s.w.actor, pending.id as string, {
        organization_id: SCHOOL,
        intent_id: 'intent-alloc-pending',
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_ENROLMENT_NOT_COMMITTED));
    expect(s.w.db.rows('tertiary_admission_identifiers')).toHaveLength(0);
    const caseId = s.seedCase(1);
    // A client-supplied admission_number is ignored: the server allocates it.
    const first = await s.enrolments.enrol(s.w.actor, {
      organization_id: SCHOOL,
      case_id: caseId,
      learner_ref: learnerId(1),
      intent_id: 'intent-enrol-1',
      admission_number: 'HACK/0000/999999',
    } as never);
    expect(first.admission_number).not.toBe('HACK/0000/999999');
    expect(first).toMatchObject({
      state: 'COMMITTED',
      admission_number: 'ABC/2026/000001',
      replayed: false,
    });
    // Mutable, sensitive attributes change afterwards; the number does not.
    (
      s.w.db.rows('tertiary_admission_cases')[0].evidence as Array<{
        fields: Record<string, string>;
      }>
    )[0].fields = { nationality: 'NG', department: 'MEDICINE' };
    const replay = await s.enrol(caseId, 1);
    expect(replay).toMatchObject({
      id: first.id,
      admission_number: first.admission_number,
      replayed: true,
    });
    expect(first.admission_number).not.toMatch(/KE|NG|LAW|MEDICINE/);
    // The identifier service itself replays the same number on a second call.
    const alloc = () =>
      s.identifiers.allocateFor(s.w.actor, first.id, {
        organization_id: SCHOOL,
        intent_id: 'intent-alloc-again',
      });
    expect(await alloc()).toMatchObject({
      admission_number: first.admission_number,
      replayed: true,
    });
    expect(await alloc()).toMatchObject({
      admission_number: first.admission_number,
      replayed: true,
    });
    expect(s.w.db.rows('tertiary_admission_identifiers')).toHaveLength(1);
    // Numbers are school-scoped: a sibling school cannot allocate for it.
    await expect(
      s.identifiers.allocateFor(
        {
          ...s.w.actor,
          scope: { tenantWide: false, organizationIds: [SIBLING_SCHOOL] },
        },
        first.id,
        { organization_id: SIBLING_SCHOOL, intent_id: 'intent-alloc-s' },
      ),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_ENROLMENT_NOT_COMMITTED));
    // Concurrent allocation stays unique.
    const many = await Promise.all(
      [2, 3, 4, 5].map((n) => s.enrol(s.seedCase(n), n)),
    );
    expect(new Set(many.map((m) => m.admission_number)).size).toBe(4);
  });
});
