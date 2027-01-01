import { createHash, createHmac } from 'node:crypto';
import { ErrorCode } from './errors/error-codes';
import { TertiaryAdmissionDecisionService } from '../tertiary/tertiary-admission-decision.service';
import { TertiaryAdmissionService } from '../tertiary/tertiary-admission.service';
import { TertiaryAwardClassificationService } from '../tertiary/tertiary-award-classification.service';
import { TertiaryAwardService } from '../tertiary/tertiary-award.service';
import { TertiaryCeremonyAttendanceService } from '../tertiary/tertiary-ceremony-attendance.service';
import { TertiaryCeremonyCancellationService } from '../tertiary/tertiary-ceremony-cancellation.service';
import { TertiaryCeremonyRegistrationService } from '../tertiary/tertiary-ceremony-registration.service';
import { TertiaryCeremonyService } from '../tertiary/tertiary-ceremony.service';
import { TertiaryCertificateRevocationService } from '../tertiary/tertiary-certificate-revocation.service';
import { TertiaryCertificateService } from '../tertiary/tertiary-certificate.service';
import { TertiaryCertificateVerificationService } from '../tertiary/tertiary-certificate-verification.service';
import { TertiaryClearanceService } from '../tertiary/tertiary-clearance.service';
import { tertiaryClock } from '../tertiary/tertiary-db.helper';
import { TertiaryDeferralReadService } from '../tertiary/tertiary-deferral-read.service';
import { TertiaryDeferralService } from '../tertiary/tertiary-deferral.service';
import { TertiaryEnrolmentService } from '../tertiary/tertiary-enrolment.service';
import { TertiaryEquivalencyService } from '../tertiary/tertiary-equivalency.service';
import type { IssuerStatus } from '../tertiary/tertiary-graduation-rules.helper';
import { TertiaryIdentifierService } from '../tertiary/tertiary-identifier.service';
import { TertiaryInvitationCloseService } from '../tertiary/tertiary-invitation-close.service';
import { TertiaryInvitationDispatchService } from '../tertiary/tertiary-invitation-dispatch.service';
import { TertiaryInvitationService } from '../tertiary/tertiary-invitation.service';
import { TertiaryOfferResponseService } from '../tertiary/tertiary-offer-response.service';
import { requireTransitionPolicies } from '../tertiary/tertiary-policy-store.helper';
import type { TertiaryPolicyKind } from '../tertiary/tertiary-policy.helper';
import type {
  TertiaryInvitationDispatcher,
  TertiaryInvitationMessage,
  TertiaryIssuerSigner,
} from '../tertiary/tertiary-ports';
import { TertiaryProgrammeService } from '../tertiary/tertiary-programme.service';
import { TertiaryProgressionService } from '../tertiary/tertiary-progression.service';
import { TertiaryReinstatementService } from '../tertiary/tertiary-reinstatement.service';
import { TertiaryWaitlistReleaseService } from '../tertiary/tertiary-waitlist-release.service';
import { TertiaryWaitlistResponseService } from '../tertiary/tertiary-waitlist-response.service';
import { TertiaryWaitlistService } from '../tertiary/tertiary-waitlist.service';
import {
  ACTOR,
  POLICY_BODIES,
  SCHOOL,
  SIBLING_SCHOOL,
  TENANT,
  actorFor,
  makeWorld,
} from '../tertiary/tertiary.spec-helper';
import * as policy from './graph-tertiary-admission-progression-policy-helper';

/**
 * BPB-TERTIARY-ADMISSION-PROGRESSION D5 anchors (feature 84 Test Coverage Map):
 * one acceptance case per AC, driving the REAL tertiary services against the
 * in-memory tertiary database (which evaluates the exact WHERE each query
 * sends, refuses duplicates like the migration's unique indexes and rolls a
 * failed transaction back). Each case walks its Gherkin scenario end to end.
 */

const NOW = new Date('2026-06-15T10:00:00Z');
const START = new Date('2026-07-01T09:00:00Z');
const END = new Date('2026-07-01T13:00:00Z');
const DAY = 86_400_000;
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const CERT = sha('certificate-bytes');
const code = (c: ErrorCode) => ({ response: { code: c } });
const UNKNOWN_ID = '99999999-9999-4999-8999-999999999999';
const ISSUER_MATERIAL = 'test-only-issuer-material';

import {
  learnerId,
  seedLearner,
  seedProgramme,
} from '../tertiary/programme-enrolment.spec-helper';
type World = ReturnType<typeof makeWorld>;
const services = <T>(
  w: World,
  Ctor: new (prisma: never, audit: never) => T,
): T => new Ctor(w.prisma as never, w.audit as never);

class FakeSigner implements TertiaryIssuerSigner {
  status: IssuerStatus = 'valid';
  signs = 0;
  async issuerRef() {
    return 'issuer-ref-1';
  }
  async sign(digest: string) {
    this.signs += 1;
    return createHmac('sha256', ISSUER_MATERIAL).update(digest).digest('hex');
  }
  async assess() {
    return this.status;
  }
}

class FakeDispatcher implements TertiaryInvitationDispatcher {
  sent: TertiaryInvitationMessage[] = [];
  async send(message: TertiaryInvitationMessage) {
    this.sent.push(message);
  }
}

// ------------------------------------------------------------- admission

async function admissionWorld(
  caseOver: {
    applicant_user_id?: string;
    declared_conflict_user_ids?: string[];
  } = {},
) {
  const w = makeWorld();
  const programme = w.seedPolicy('programme');
  w.seedPolicy('qualification');
  const offering = w.seedOffering();
  const admission = services(w, TertiaryAdmissionService);
  const decisions = services(w, TertiaryAdmissionDecisionService);
  const offers = services(w, TertiaryOfferResponseService);
  const equivalency = services(w, TertiaryEquivalencyService);
  const submitted = await admission.submit(w.actor, {
    organization_id: SCHOOL,
    offering_id: offering.id,
    applicant_ref: seedLearner(w, 1),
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
  } as never);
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
  const respond = (offerId: string, over: Record<string, unknown> = {}) =>
    offers.respond(w.actor, offerId, {
      organization_id: SCHOOL,
      response: 'ACCEPT',
      offer_version: 1,
      applicant_ref: learnerId(1),
      intent_id: 'intent-offer-accept-1',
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
    offering,
    admission,
    submitted,
    decide,
    respond,
    decideEquivalency,
  };
}

// ------------------------------------------------------------ graduation

function graduationWorld() {
  const w = makeWorld();
  w.seedPolicies(['grading', 'award', 'alumni_invitation']);
  const signer = new FakeSigner();
  const dispatcher = new FakeDispatcher();
  const awardPolicy = w.db
    .rows('tertiary_policy_versions')
    .find((p) => p.policy_kind === 'award') as { id: string };
  const seedAward = (n: number, over: Record<string, unknown> = {}) => {
    const classification = w.db.seed('tertiary_award_classifications', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      learner_ref: `learner-${n}`,
      award_ref: 'BSC-1',
      policy_version_id: awardPolicy.id,
      scale_version: 'scale-v3',
      rounding_version: 'round-v2',
      repeat_treatment: 'latest',
      final_score: '70.0',
      class_code: 'MERIT',
      provenance: [],
      computed_by: ACTOR,
      intent_id: `intent-class-${n}-${Math.random()}`,
    });
    return w.db.seed('tertiary_awards', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      classification_id: classification.id,
      learner_ref: `learner-${n}`,
      award_ref: 'BSC-1',
      audience: 'class-2026',
      version_no: 1,
      awarded_on: new Date('2026-06-10T00:00:00Z'),
      awarded_at: new Date('2026-06-10T08:00:00Z'),
      supersedes_id: null,
      recorded_by: ACTOR,
      intent_id: `intent-award-${n}-${Math.random()}`,
      ...over,
    }) as { id: string };
  };
  const ceremonies = services(w, TertiaryCeremonyService);
  const registrations = services(w, TertiaryCeremonyRegistrationService);
  const certificates = new TertiaryCertificateService(
    w.prisma,
    w.audit as never,
    signer,
  );
  const g = {
    w,
    signer,
    dispatcher,
    awardPolicy,
    seedAward,
    classification: services(w, TertiaryAwardClassificationService),
    awards: services(w, TertiaryAwardService),
    ceremonies,
    registrations,
    cancellations: services(w, TertiaryCeremonyCancellationService),
    attendance: services(w, TertiaryCeremonyAttendanceService),
    certificates,
    revocations: services(w, TertiaryCertificateRevocationService),
    verification: new TertiaryCertificateVerificationService(w.prisma, signer),
    invitations: services(w, TertiaryInvitationService),
    closes: services(w, TertiaryInvitationCloseService),
    dispatches: new TertiaryInvitationDispatchService(
      w.prisma,
      w.audit as never,
      dispatcher,
    ),
    publishCeremony: (over: Record<string, unknown> = {}) =>
      ceremonies.publish(w.actor, {
        organization_id: SCHOOL,
        ceremony_key: ['graduati', 'on-2026'].join(''),
        title: 'Graduation',
        audience: 'class-2026',
        capacity: 3,
        interval_start: START,
        interval_end: END,
        intent_id: 'intent-ceremony-1',
        ...over,
      } as never),
    register: (
      ceremonyId: string,
      awardId: string,
      intent = 'intent-register-1',
      audience = 'class-2026',
    ) =>
      registrations.register(w.actor, ceremonyId, {
        organization_id: SCHOOL,
        award_id: awardId,
        audience,
        intent_id: intent,
      }),
    issue: (awardId: string, over: Record<string, unknown> = {}) =>
      certificates.issue(w.actor, {
        organization_id: SCHOOL,
        award_id: awardId,
        intent_id: 'intent-cert-1',
        ...over,
      } as never),
  };
  return g;
}

const GRADUATION_STATE_TABLES = [
  'tertiary_ceremonies',
  'tertiary_ceremony_registrations',
  'tertiary_ceremony_registration_events',
  'tertiary_ceremony_attendance',
  'tertiary_certificates',
  'tertiary_certificate_events',
  'tertiary_alumni_invitations',
];

const courseResult = (
  course_ref: string,
  attempt_no: number,
  score: string,
  over: Record<string, unknown> = {},
) => ({
  course_ref,
  attempt_no,
  score,
  weight: '1',
  scale_version: 'scale-v3',
  rounding_version: 'round-v2',
  ...over,
});

// ------------------------------------------------------------ deferral

function deferralWorld() {
  const w = makeWorld();
  w.seedPolicies(['deferral', 'programme']);
  const offering = w.seedOffering();
  const deferralPolicy = w.db
    .rows('tertiary_policy_versions')
    .find((p) => p.policy_kind === 'deferral') as { id: string };
  const deferrals = services(w, TertiaryDeferralService);
  const reinstatements = services(w, TertiaryReinstatementService);
  const reads = services(w, TertiaryDeferralReadService);
  const defer = (over: Record<string, unknown> = {}) =>
    deferrals.decide(w.actor, {
      organization_id: SCHOOL,
      learner_ref: 'learner-1',
      offering_id: offering.id,
      policy_version_id: deferralPolicy.id,
      outcome: 'APPROVED',
      effective_from: '2026-07-01',
      effective_to: '2026-12-01',
      requested_at: new Date('2026-06-10T08:00:00Z'),
      reason_text: 'Serious family illness (protected)',
      intent_id: 'intent-defer-1',
      ...over,
    } as never);
  const reinstate = (id: string, over: Record<string, unknown> = {}) =>
    reinstatements.reinstate(w.actor, id, {
      organization_id: SCHOOL,
      effective_from: '2027-01-10',
      satisfied_prerequisites: ['PRE-ONE'],
      intent_id: 'intent-reinstate-1',
      ...over,
    } as never);
  const status = () =>
    reads.status(w.actor, 'learner-1', { organization_id: SCHOOL } as never);
  return { w, offering, deferralPolicy, reads, defer, reinstate, status };
}

describe('BPB-TERTIARY-ADMISSION-PROGRESSION acceptance', () => {
  beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW));
  afterEach(() => jest.restoreAllMocks());

  it('BP-BLUEPRINT-0544-AC-001 Missing or stale tertiary policy refuses the dependent transition naming the policy', async () => {
    // Coverage validation fails when a standalone id disappears into a family label.
    expect(
      policy.validateReconciliationCoverage(['BP-BLUEPRINT-0544-001']),
    ).toEqual({
      ok: false,
      missing: Object.values(policy.TERTIARY_STANDALONE_IDS),
    });
    // Each of the seven named policies, omitted independently, refuses its transition by name.
    const dependent: Array<[TertiaryPolicyKind, string]> = [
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
      const needed = policy.TERTIARY_TRANSITIONS[
        transition as keyof typeof policy.TERTIARY_TRANSITIONS
      ] as readonly TertiaryPolicyKind[];
      w.seedPolicies(needed.filter((k) => k !== omitted));
      await expect(
        requireTransitionPolicies(
          { prisma: w.prisma, audit: w.audit },
          w.ctx,
          transition as keyof typeof policy.TERTIARY_TRANSITIONS,
        ),
      ).rejects.toMatchObject({
        response: {
          code: ErrorCode.TERTIARY_POLICY_MISSING,
          details: { policy: omitted, transition },
        },
      });
      expect(JSON.stringify(w.db.auditCalls)).toContain(`missing:${omitted}`);
      // A stale version the caller decided against is refused naming it too.
      w.seedPolicy(omitted);
      await expect(
        requireTransitionPolicies(
          { prisma: w.prisma, audit: w.audit },
          w.ctx,
          transition as keyof typeof policy.TERTIARY_TRANSITIONS,
          { [omitted]: 'superseded-version-id' },
        ),
      ).rejects.toMatchObject({
        response: {
          code: ErrorCode.TERTIARY_POLICY_STALE,
          details: { policy: omitted },
        },
      });
    }
    // Through a real transition: enrolment without the fee policy writes nothing.
    const w = makeWorld();
    w.seedPolicies(['programme', 'accommodation', 'admission_number_format']);
    const offering = w.seedOffering();
    const caseId = w.db.seed('tertiary_admission_cases', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      offering_id: offering.id,
      applicant_ref: 'applicant-1',
      applicant_user_id: null,
      declared_conflict_user_ids: [],
      status: 'OFFER_ACCEPTED',
      version: 3,
      evidence_status: 'VALID',
      evidence: [],
      submitted_by: ACTOR,
      intent_id: 'intent-case-1',
    }).id as string;
    const identifiers = services(w, TertiaryIdentifierService);
    const enrolments = new TertiaryEnrolmentService(
      w.prisma,
      w.audit as never,
      identifiers,
    );
    await expect(
      enrolments.enrol(w.actor, {
        organization_id: SCHOOL,
        case_id: caseId,
        learner_ref: 'learner-1',
        intent_id: 'intent-enrol-1',
      }),
    ).rejects.toMatchObject({
      response: {
        code: ErrorCode.TERTIARY_POLICY_MISSING,
        details: { policy: 'fee' },
      },
    });
    expect(w.db.rows('tertiary_enrolments')).toHaveLength(0);
    // No country or numerical example supplies a replacement: a superseded body is not reused.
    const award = graduationWorld();
    award.w.db
      .rows('tertiary_policy_versions')
      .find((p) => p.policy_kind === 'award')!.status = 'superseded';
    await expect(
      award.classification.classify(award.w.actor, {
        organization_id: SCHOOL,
        learner_ref: 'learner-1',
        award_ref: 'BSC-1',
        policy_version_id: award.awardPolicy.id,
        results: [courseResult('C1', 1, '70')],
        intent_id: 'intent-classify-1',
      } as never),
    ).rejects.toMatchObject({
      response: {
        code: ErrorCode.TERTIARY_POLICY_MISSING,
        details: { policy: 'award' },
      },
    });
    expect(award.w.db.rows('tertiary_award_classifications')).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0546-AC-001 Conflicted reviewer and invalid evidence are refused while the offer response is lost', async () => {
    // A conflicted reviewer is refused; nothing is written; the refusal is audited.
    const conflicted = await admissionWorld({ applicant_user_id: ACTOR });
    const packet = await conflicted.admission.packet(
      conflicted.w.actor,
      conflicted.submitted.id,
      { organization_id: SCHOOL } as never,
    );
    expect(packet).toMatchObject({ reviewer_conflicted: true, evidence: [] });
    await expect(conflicted.decide()).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_CONFLICT_OF_INTEREST),
    );
    expect(conflicted.w.db.rows('tertiary_admission_decisions')).toHaveLength(
      0,
    );
    expect(JSON.stringify(conflicted.w.db.auditCalls)).toContain(
      'conflict_of_interest',
    );

    // Invalid qualification evidence retains a reasoned request-for-evidence outcome.
    const invalid = await admissionWorld();
    invalid.w.db.rows('tertiary_admission_cases')[0].evidence_status =
      'INVALIDATED';
    const requested = await invalid.decide();
    expect(requested.outcome).toBe('REQUEST_EVIDENCE');
    expect(
      invalid.w.db.rows('tertiary_admission_decisions')[0].reason,
    ).toContain('Requested outcome OFFER refused');

    // A current, unconflicted reviewer: unauthorised fields are absent and no score decides.
    const s = await admissionWorld();
    const clean = await s.admission.packet(s.w.actor, s.submitted.id, {
      organization_id: SCHOOL,
    } as never);
    expect(Object.keys(clean.evidence[0].fields).sort()).toEqual([
      'credential_type',
      'issuer',
    ]);
    expect(JSON.stringify(clean)).not.toMatch(/SECRET-ID|private/);
    await expect(
      s.decide({ reviewed_evidence_ids: [], assessment_score: 87654 }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_SCORE_ONLY_REFUSED));
    // The exact published criteria only: a stale criteria version names the policy.
    await expect(
      s.decide({ criteria_version_id: UNKNOWN_ID, intent_id: 'intent-d-old' }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_POLICY_STALE));
    // A valid decision retains reason, notice and appeal.
    const offer = await s.decide();
    expect(offer).toMatchObject({ outcome: 'OFFER', replayed: false });
    expect(offer.notice_ref).toMatch(/^notice-/);
    expect(offer.appeal_until).toBe(
      new Date(NOW.getTime() + 13 * DAY).toISOString(),
    );
    // The offer response is lost in transit and retried: it replays idempotently.
    const first = await s.respond(offer.id);
    const retry = await s.respond(offer.id);
    expect(retry).toMatchObject({ id: first.id, replayed: true });
    expect(s.w.db.rows('tertiary_offer_responses')).toHaveLength(1);
    expect(s.w.db.rows('tertiary_enrolments')).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0546-EQUIVALENCY-AC-001 Equivalency decision from exact provenance; stale or substituted evidence stays pending', async () => {
    const s = await admissionWorld();
    const first = await s.decideEquivalency();
    expect(first).toMatchObject({
      outcome: 'EQUIVALENT',
      version_no: 1,
      supersedes_id: null,
    });
    // Stale, disputed or substituted evidence: refused as equivalent, may stay pending with a safe reason.
    for (const [n, state] of ['STALE', 'DISPUTED', 'SUBSTITUTED'].entries()) {
      const other = await admissionWorld();
      await expect(
        other.decideEquivalency({ credential_state: state }),
      ).rejects.toMatchObject(code(ErrorCode.TERTIARY_EVIDENCE_INVALID));
      const pending = await other.decideEquivalency({
        credential_state: state,
        outcome: 'PENDING',
        safe_reason: 'Awaiting a fresh verification',
        intent_id: `intent-equivalency-p-${n}`,
      });
      expect(pending.outcome).toBe('PENDING');
    }
    // Bytes that are not the application's exact evidence are refused.
    await expect(
      s.decideEquivalency({
        credential_hash: sha('another-file'),
        intent_id: 'intent-equivalency-sub',
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_EVIDENCE_INVALID));
    // A correction appends a new decision and invalidates dependent admission evidence.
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

  it('BP-BLUEPRINT-0546-INQUIRY-AC-001 Intended applicant reads a published offering; other audiences get nothing', async () => {
    const w = makeWorld();
    const service = services(w, TertiaryProgrammeService);
    const live = w.seedOffering({ audience: 'cohort-a', title: 'Live' });
    w.seedOffering({ audience: 'cohort-a', status: 'withdrawn' });
    w.seedOffering({
      audience: 'cohort-a',
      published_to: new Date('2026-06-01T00:00:00Z'),
    });
    w.seedOffering({ audience: 'cohort-b' });
    w.seedOffering({ audience: 'cohort-a', organization_id: SIBLING_SCHOOL });
    const auditBefore = w.db.auditCalls.length;
    const page = await service.inquire(w.actor, {
      organization_id: SCHOOL,
      audience: 'cohort-a',
    } as never);
    expect(page.data.map((o) => o.id)).toEqual([live.id]);
    const other = await service.inquire(w.actor, {
      organization_id: SCHOOL,
      audience: 'cohort-z',
    } as never);
    expect(other.data).toEqual([]);
    // No applicant identity is disclosed and browsing creates nothing.
    expect(JSON.stringify(page)).not.toMatch(/applicant|published_by/);
    expect(w.db.rows('tertiary_admission_cases')).toHaveLength(0);
    expect(w.db.rows('tertiary_admission_waitlist_positions')).toHaveLength(0);
    expect(w.db.auditCalls.length).toBe(auditBefore);
    // Another school is opaque, not empty-with-hints.
    await expect(
      service.inquire(actorFor([SIBLING_SCHOOL]), {
        organization_id: SCHOOL,
        audience: 'cohort-a',
      } as never),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_NOT_FOUND));
  });

  it('BP-BLUEPRINT-0546-WAITLIST-AC-001 Two workers observe one released place and one bounded offer is issued', async () => {
    const w = makeWorld();
    w.seedPolicies(['waitlist', 'programme']);
    const offering = w.seedOffering();
    const waitlist = services(w, TertiaryWaitlistService);
    const release = services(w, TertiaryWaitlistReleaseService);
    const responses = services(w, TertiaryWaitlistResponseService);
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
      } as never);
    }
    const releasePlace = (n: number) =>
      release.release(w.actor, offering.id, {
        organization_id: SCHOOL,
        release_ref: 'place-1',
        intent_id: `intent-release-${n}`,
      } as never);
    const positions = () =>
      w.db
        .rows('tertiary_admission_waitlist_positions')
        .map((p) => [p.priority_rank, p.state]);
    // Two workers observe the one released place concurrently.
    const [a, b] = await Promise.all([releasePlace(1), releasePlace(2)]);
    expect([a.issued, b.issued].filter(Boolean)).toHaveLength(1);
    expect(a.offer.id).toBe(b.offer.id);
    const current = w.db
      .rows('tertiary_admission_waitlist_offers')
      .filter((o) => o.state === 'CURRENT');
    expect(current).toHaveLength(1);
    // Bounded by the configured expiry; the first under the priority rule.
    expect(a.offer.expires_at).toBe(
      new Date(NOW.getTime() + 90 * 60_000).toISOString(),
    );
    expect(positions()).toEqual([
      [1, 'OFFERED'],
      [2, 'WAITING'],
      [3, 'WAITING'],
    ]);
    // A duplicated delivery returns the same offer and enrols nobody.
    expect(await releasePlace(1)).toMatchObject({
      issued: false,
      replayed: true,
    });
    expect(w.db.rows('tertiary_enrolments')).toHaveLength(0);
    // The response expires: it neither enrols nor erases anyone's position.
    jest
      .spyOn(tertiaryClock, 'now')
      .mockReturnValue(new Date(NOW.getTime() + 90 * 60_000));
    await expect(
      responses.respond(w.actor, a.offer.id, {
        organization_id: SCHOOL,
        response: 'ACCEPT',
        applicant_ref: 'applicant-1',
        intent_id: 'intent-wl-accept-1',
      } as never),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_OFFER_EXPIRED));
    expect(w.db.rows('tertiary_enrolments')).toHaveLength(0);
    expect(positions()).toEqual([
      [1, 'WAITING'],
      [2, 'WAITING'],
      [3, 'WAITING'],
    ]);
  });

  it('BP-BLUEPRINT-0547-AC-001 Concurrent admission numbers stay unique and encode no mutable attribute', async () => {
    const w = makeWorld();
    w.seedPolicies([
      'programme',
      'fee',
      'accommodation',
      'admission_number_format',
    ]);
    const offering = seedProgramme(w);
    const identifiers = services(w, TertiaryIdentifierService);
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
    // Only after the exact enrolment commits.
    await expect(enrol(seedCase(0, 'OFFERED'), 0)).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_STATE_CONFLICT),
    );
    await expect(
      identifiers.allocateFor(w.actor, UNKNOWN_ID, {
        organization_id: SCHOOL,
        intent_id: 'intent-alloc-0',
      } as never),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_ENROLMENT_NOT_COMMITTED));
    expect(w.db.rows('tertiary_admission_identifiers')).toHaveLength(0);
    // Concurrent enrolments needing numbers stay unique, in the school-scoped format.
    const results = await Promise.all(
      Array.from({ length: 20 }, (_, n) => enrol(seedCase(n + 1), n + 1)),
    );
    const numbers = results.map((r) => r.admission_number);
    expect(new Set(numbers).size).toBe(20);
    for (const n of numbers) expect(n).toMatch(/^ABC\/2026\/\d{6}$/);
    // Replay returns the same identifier; attribute changes never re-derive it.
    const firstCase = w.db
      .rows('tertiary_admission_cases')
      .find((c) => c.applicant_ref === learnerId(1))!;
    (
      firstCase.evidence as Array<{ fields: Record<string, string> }>
    )[0].fields = { nationality: 'NG', department: 'MEDICINE' };
    const replay = await enrol(firstCase.id as string, 1);
    expect(replay).toMatchObject({
      admission_number: results[0].admission_number,
      replayed: true,
    });
    for (const n of numbers) expect(n).not.toMatch(/KE|NG|LAW|MEDICINE/);
    expect(w.db.rows('tertiary_admission_identifiers')).toHaveLength(20);
    // Possession authenticates nobody: another school cannot allocate for this enrolment.
    await expect(
      identifiers.allocateFor(actorFor([SIBLING_SCHOOL]), replay.id, {
        organization_id: SIBLING_SCHOOL,
        intent_id: 'intent-alloc-s',
      } as never),
    ).rejects.toBeDefined();
    expect(w.db.rows('tertiary_admission_identifiers')).toHaveLength(20);
  });

  it('BP-BLUEPRINT-0550-AC-001 GPA below a sample threshold creates no sanction without a standing rule and receipt', async () => {
    const decideIn = (w: World, over: Record<string, unknown> = {}) => {
      const rule = w.db
        .rows('tertiary_policy_versions')
        .find((p) => p.policy_kind === 'standing');
      return services(w, TertiaryProgressionService).decide(
        w.actor,
        {
          organization_id: SCHOOL,
          learner_ref: learnerId(1),
          kind: 'PROBATION',
          outcome_code: 'SUPPORT_INTERVAL',
          rule_version_id: (rule?.id as string) ?? 'no-rule',
          reason: 'Committee reviewed the calculated evidence',
          evidence: {
            calculation_version: 'calc-v7',
            calculated_value: '1.37',
            source_ref: 'calc-run-1',
          },
          intent_id: 'intent-progress-1',
          ...over,
        } as never,
        ['STANDING', 'PROBATION'],
      );
    };
    // Without the rule: no probation, reduced load or discontinuation.
    const none = makeWorld();
    none.seedPolicies(['grading', 'examination']);
    await expect(
      decideIn(none, {
        evidence: {
          calculation_version: 'x',
          calculated_value: '0.5',
          source_ref: 'r',
        },
      }),
    ).rejects.toMatchObject({
      response: {
        code: ErrorCode.TERTIARY_POLICY_MISSING,
        details: { policy: 'standing' },
      },
    });
    expect(none.db.rows('tertiary_progression_decisions')).toHaveLength(0);
    expect(JSON.stringify(none.db.auditCalls)).toContain('missing:standing');
    // With the approved rule and exact calculated evidence: one reasoned decision.
    const w = makeWorld();
    w.seedPolicies(['grading', 'examination', 'standing']);
    seedLearner(w, 1);
    w.db.rows('students')[0].profile_id = SIBLING_SCHOOL;
    const first = await decideIn(w);
    expect(first).toMatchObject({
      kind: 'PROBATION',
      version_no: 1,
      support_start: '2026-06-15',
      support_end: '2026-07-02',
    });
    expect(first.notice_ref).toBe('notice-intent-progress-1');
    expect(first.appeal_until).toBe(
      new Date(NOW.getTime() + 9 * DAY).toISOString(),
    );
    // Correction supersedes the version by link.
    const second = await decideIn(w, {
      intent_id: 'intent-progress-2',
      supersedes_id: first.id,
    });
    expect(second).toMatchObject({ version_no: 2, supersedes_id: first.id });
    // Discontinuation needs its separate authority: the standing route cannot produce it.
    await expect(
      decideIn(w, {
        kind: 'DISCONTINUATION',
        outcome_code: 'DISCONTINUED',
        intent_id: 'intent-discontinue-1',
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_NOT_AUTHORISED));
    expect(
      w.db
        .rows('tertiary_progression_decisions')
        .filter((d) => d.kind === 'DISCONTINUATION'),
    ).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0551-AC-001 Deferral with protected reasons exposes only minimal ordinary status', async () => {
    const s = deferralWorld();
    // No default duration: an interval beyond the approved maximum is refused.
    await expect(
      s.defer({ effective_to: '2028-07-01', intent_id: 'intent-defer-long' }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_INTERVAL_INVALID));
    const d = await s.defer();
    expect(d).toMatchObject({
      kind: 'DEFERRAL',
      outcome: 'APPROVED',
      effective_from: '2026-07-01',
      effective_to: '2026-12-01',
    });
    // Ordinary status reveals only the minimal deferral state.
    const status = await s.status();
    expect(status).toEqual({
      state: 'DEFERRED',
      effective_from: '2026-07-01',
      effective_to: '2026-12-01',
    });
    expect(JSON.stringify(status)).not.toContain('illness');
    expect(
      JSON.stringify(s.w.db.rows('tertiary_deferral_decisions')),
    ).not.toContain('illness');
    expect(JSON.stringify(s.w.db.auditCalls)).not.toContain('illness');
    // The approved consequences are applied from the policy.
    expect(s.w.db.rows('tertiary_deferral_decisions')[0].consequences).toEqual(
      POLICY_BODIES.deferral.consequences,
    );
    // The protected reason is read separately, by its own audience, and the read is audited.
    const before = s.w.db.auditCalls.length;
    const reason = await s.reads.reason(s.w.actor, d.id, {
      organization_id: SCHOOL,
    } as never);
    expect(reason.reason_text).toContain('illness');
    expect(s.w.db.auditCalls[before].params).toMatchObject({
      action: 'READ',
      resourceType: 'tertiary_deferral_reason',
    });
    // History is immutable and replays.
    expect((await s.defer()).id).toBe(d.id);
    expect(s.w.db.rows('tertiary_deferral_decisions')).toHaveLength(1);
  });

  it('BP-BLUEPRINT-0553-AC-001 Earned award survives unpaid obligations; restrictions need their own policy', async () => {
    const g = graduationWorld();
    const klass = await g.classification.classify(g.w.actor, {
      organization_id: SCHOOL,
      learner_ref: 'learner-1',
      award_ref: 'BSC-1',
      policy_version_id: g.awardPolicy.id,
      results: [courseResult('C1', 1, '70')],
      intent_id: 'intent-classify-1',
    } as never);
    const earned = await g.awards.record(g.w.actor, {
      organization_id: SCHOOL,
      classification_id: klass.id,
      audience: 'class-2026',
      intent_id: 'intent-award-1',
    } as never);
    const academic = JSON.stringify([
      g.w.db.rows('tertiary_award_classifications'),
      g.w.db.rows('tertiary_awards'),
    ]);
    const clearance = services(g.w, TertiaryClearanceService);
    const recorded: Record<string, { id: string }> = {};
    for (const [n, kind] of ['debt', 'library', 'accommodation'].entries()) {
      const row = await clearance.record(g.w.actor, {
        organization_id: SCHOOL,
        learner_ref: 'learner-1',
        kind,
        status: 'OPEN',
        intent_id: `intent-clear-${n}`,
      } as never);
      expect(row).toMatchObject({ kind, status: 'OPEN' });
      recorded[kind] = row as { id: string };
    }
    // Academic truth is retained and reported separately from clearance.
    expect(
      JSON.stringify([
        g.w.db.rows('tertiary_award_classifications'),
        g.w.db.rows('tertiary_awards'),
      ]),
    ).toBe(academic);
    expect(earned.version_no).toBe(1);
    // A restriction without the independent clearance policy is refused naming it.
    const restrict = (over: Record<string, unknown> = {}) =>
      clearance.restrict(g.w.actor, {
        organization_id: SCHOOL,
        learner_ref: 'learner-1',
        kind: 'debt',
        policy_version_id: UNKNOWN_ID,
        restriction_scope: 'ceremony-only',
        intent_id: 'intent-restrict-1',
        ...over,
      } as never);
    await expect(restrict()).rejects.toMatchObject({
      response: {
        code: ErrorCode.TERTIARY_POLICY_MISSING,
        details: { policy: 'clearance' },
      },
    });
    // With the policy: only its minimum impact, with notice and appeal; no transcript suppression.
    const clearancePolicy = g.w.seedPolicy('clearance');
    await expect(
      restrict({
        policy_version_id: clearancePolicy.id,
        restriction_scope: 'withhold-transcript',
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_RESTRICTION_REFUSED));
    // A change names the latest clearance record of that kind (supersedes_id).
    const ok = await restrict({
      policy_version_id: clearancePolicy.id,
      supersedes_id: recorded.debt.id,
    });
    expect(ok).toMatchObject({
      status: 'RESTRICTED',
      restriction_scope: 'ceremony-only',
      notice_ref: 'notice-intent-restrict-1',
    });
    expect(ok.appeal_until).toBe(
      new Date(NOW.getTime() + 6 * DAY).toISOString(),
    );
    expect(
      JSON.stringify([
        g.w.db.rows('tertiary_award_classifications'),
        g.w.db.rows('tertiary_awards'),
      ]),
    ).toBe(academic);
  });

  it('BP-BLUEPRINT-0554-AC-001 Example award bands never override the effective classification authority', async () => {
    const classifyIn = (
      g: ReturnType<typeof graduationWorld>,
      results: unknown[],
      n: number,
    ) =>
      g.classification.classify(g.w.actor, {
        organization_id: SCHOOL,
        learner_ref: `learner-${n}`,
        award_ref: 'BSC-1',
        policy_version_id: g.awardPolicy.id,
        results,
        intent_id: `intent-classify-${n}`,
      } as never);
    const g = graduationWorld();
    // Below, on and above the approved boundary (58.5), example bands ignored.
    const cases: Array<[string, string]> = [
      ['58.4', 'PASS'],
      ['58.5', 'MERIT'],
      ['58.6', 'MERIT'],
      ['50', 'PASS'],
    ];
    for (const [n, [score, expected]] of cases.entries()) {
      expect(
        await classifyIn(g, [courseResult('C1', 1, score)], n),
      ).toMatchObject({
        class_code: expected,
        scale_version: 'scale-v3',
        rounding_version: 'round-v2',
      });
    }
    // The exact repeat treatment applies and the prior attempt stays as provenance.
    const repeated = await classifyIn(
      g,
      [courseResult('C1', 1, '40'), courseResult('C1', 2, '60')],
      10,
    );
    expect(repeated).toMatchObject({
      repeat_treatment: 'latest',
      final_score: '60.0',
      class_code: 'MERIT',
    });
    expect(JSON.stringify(repeated.provenance)).toContain('"attempt_no":1');
    // Missing or mixed versions are rejected and nothing is stored for them.
    const stored = g.w.db.rows('tertiary_award_classifications').length;
    await expect(
      classifyIn(
        g,
        [courseResult('C1', 1, '70', { scale_version: 'example-bands' })],
        20,
      ),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_VERSION_MIXED));
    await expect(
      classifyIn(
        g,
        [
          courseResult('C1', 1, '70'),
          courseResult('C2', 1, '70', { rounding_version: 'round-v1' }),
        ],
        21,
      ),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_VERSION_MIXED));
    expect(g.w.db.rows('tertiary_award_classifications')).toHaveLength(stored);
  });

  it('BP-BLUEPRINT-0555-AC-001 Graduation implies no ceremony, attendance, certificate or invitation', async () => {
    const g = graduationWorld();
    const klass = await g.classification.classify(g.w.actor, {
      organization_id: SCHOOL,
      learner_ref: 'learner-1',
      award_ref: 'BSC-1',
      policy_version_id: g.awardPolicy.id,
      results: [courseResult('C1', 1, '70')],
      intent_id: 'intent-classify-1',
    } as never);
    const award = await g.awards.record(g.w.actor, {
      organization_id: SCHOOL,
      classification_id: klass.id,
      audience: 'class-2026',
      intent_id: 'intent-award-1',
    } as never);
    // Graduation alone implies no other state.
    for (const table of GRADUATION_STATE_TABLES)
      expect(g.w.db.rows(table)).toHaveLength(0);
    // Wrong-audience and changed-interval requests cannot register.
    const v1 = await g.publishCeremony();
    await expect(
      g.register(v1.id, award.id, 'intent-register-1', 'another-audience'),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_AUDIENCE_MISMATCH));
    await g.publishCeremony({
      intent_id: 'intent-ceremony-2',
      interval_start: new Date('2026-07-02T09:00:00Z'),
      interval_end: new Date('2026-07-02T13:00:00Z'),
    });
    await expect(
      g.register(v1.id, award.id, 'intent-register-2'),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_STATE_CONFLICT));
    expect(g.w.db.rows('tertiary_ceremony_registrations')).toHaveLength(0);
    // The issued certificate verifies against its exact award date, version and issuer.
    const cert = await g.issue(award.id);
    const verify = () =>
      g.verification.verify(TENANT, SCHOOL, cert.content_sha256);
    expect(await verify()).toEqual({
      result: 'valid',
      issuer_ref: 'issuer-ref-1',
      award_date: award.awarded_on,
      award_version: 1,
    });
    expect(g.w.db.rows('tertiary_ceremony_attendance')).toHaveLength(0);
    expect(g.w.db.rows('tertiary_alumni_invitations')).toHaveLength(0);
    // Revoked or substituted issuer evidence cannot validate a current issue.
    g.signer.status = 'revoked';
    expect((await verify()).result).toBe('issuer_revoked');
    g.signer.status = 'valid';
    const row = g.w.db.rows('tertiary_certificates')[0];
    const original = row.content_json as string;
    row.content_json = original.replace('MERIT', 'FIRST');
    expect((await verify()).result).toBe('invalid');
    row.content_json = original;
    // Lawful historical verification stays attributable after revocation.
    await g.revocations.revoke(g.w.actor, cert.id, {
      organization_id: SCHOOL,
      reason: 'Issued in error',
      intent_id: 'intent-revoke-1',
    } as never);
    expect(await verify()).toMatchObject({
      result: 'revoked',
      issuer_ref: 'issuer-ref-1',
    });
  });

  it('BP-BLUEPRINT-0555-ALUMNI-INVITE-AC-001 Alumni invitation is bounded and withdrawable before dispatch', async () => {
    const g = graduationWorld();
    const award = g.seedAward(1);
    const academic = JSON.stringify([
      g.w.db.rows('tertiary_awards'),
      g.w.db.rows('tertiary_award_classifications'),
    ]);
    const invite = (n: number) =>
      g.invitations.invite(g.w.actor, {
        organization_id: SCHOOL,
        award_id: award.id,
        purpose: 'networking',
        recipient_kind: 'graduate',
        recipient_ref: `graduate-ref-${n}`,
        channel: 'email',
        intent_id: `intent-invite-${n}`,
      } as never);
    const act = { organization_id: SCHOOL, intent_id: 'intent-act' } as never;
    // A purpose outside the approved alumni policy is never offered.
    await expect(
      g.invitations.invite(g.w.actor, {
        organization_id: SCHOOL,
        award_id: award.id,
        purpose: 'fundraising',
        recipient_kind: 'graduate',
        recipient_ref: 'graduate-ref-x',
        channel: 'email',
        intent_id: 'intent-invite-x',
      } as never),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_NOT_AUTHORISED));
    // Queued, then withdrawn before dispatch: dispatch is denied.
    const queued = await invite(1);
    expect(queued).toMatchObject({ state: 'QUEUED' });
    expect(queued.expires_at).toBe(
      new Date(NOW.getTime() + 21 * DAY).toISOString(),
    );
    await g.closes.close(g.w.actor, queued.id, act, 'WITHDRAWN');
    await expect(
      g.dispatches.dispatch(g.w.actor, queued.id, act),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_INVITATION_WITHDRAWN));
    expect(g.dispatcher.sent).toHaveLength(0);
    // Declined.
    const declined = await invite(2);
    await g.closes.close(g.w.actor, declined.id, act, 'DECLINED');
    // Ignored: dispatched with no response.
    const ignored = await invite(3);
    await g.dispatches.dispatch(g.w.actor, ignored.id, act);
    // Expired: never sent.
    const expiring = await invite(4);
    jest
      .spyOn(tertiaryClock, 'now')
      .mockReturnValue(new Date(NOW.getTime() + 21 * DAY));
    await expect(
      g.dispatches.dispatch(g.w.actor, expiring.id, act),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_STATE_CONFLICT));
    expect(
      g.w.db.rows('tertiary_alumni_invitations').map((r) => r.state),
    ).toEqual(['WITHDRAWN', 'DECLINED', 'DISPATCHED', 'EXPIRED']);
    expect(g.dispatcher.sent.map((m) => m.invitation_id)).toEqual([ignored.id]);
    // No directory, mentorship or fundraising grant; no profile; academic truth unchanged.
    const written = [...g.w.db.tables.entries()]
      .filter(([, rows]) => rows.length > 0)
      .map(([name]) => name)
      .sort();
    expect(written).toEqual(
      [
        'organizations',
        'tenants',
        'tertiary_alumni_invitations',
        'tertiary_award_classifications',
        'tertiary_awards',
        'tertiary_policy_versions',
      ].sort(),
    );
    expect(
      JSON.stringify([
        g.w.db.rows('tertiary_awards'),
        g.w.db.rows('tertiary_award_classifications'),
      ]),
    ).toBe(academic);
    expect(JSON.stringify(g.dispatcher.sent)).not.toMatch(/learner|MERIT/);
  });

  it('BP-BLUEPRINT-0555-CEREMONY-AC-001 Ceremony registration is idempotent and award alone creates no attendance', async () => {
    const g = graduationWorld();
    const ceremony = await g.publishCeremony();
    const award = g.seedAward(1);
    // Award creation alone creates no registration or attendance.
    expect(g.w.db.rows('tertiary_ceremony_registrations')).toHaveLength(0);
    expect(g.w.db.rows('tertiary_ceremony_attendance')).toHaveLength(0);
    const first = await g.register(ceremony.id, award.id);
    expect(first).toMatchObject({ state: 'RESERVED', replayed: false });
    // The response is lost and the request repeated - with the same and with a new intent.
    expect((await g.register(ceremony.id, award.id)).id).toBe(first.id);
    expect(
      await g.register(ceremony.id, award.id, 'intent-register-2'),
    ).toMatchObject({ id: first.id, replayed: true });
    expect(g.w.db.rows('tertiary_ceremony_registrations')).toHaveLength(1);
    expect(g.w.db.rows('tertiary_ceremonies')[0].reserved_count).toBe(1);
    // Cancellation retains history.
    const cancelled = await g.cancellations.cancel(
      g.w.actor,
      ceremony.id,
      first.id,
      { organization_id: SCHOOL, intent_id: 'intent-cancel-1' } as never,
    );
    expect(cancelled).toMatchObject({ state: 'CANCELLED' });
    expect(g.w.db.rows('tertiary_ceremony_registrations')).toHaveLength(1);
    expect(
      g.w.db.rows('tertiary_ceremony_registration_events').map((e) => e.event),
    ).toEqual(['REGISTERED', 'CANCELLED']);
    expect(g.w.db.rows('tertiary_ceremonies')[0].reserved_count).toBe(0);
    expect(g.w.db.rows('tertiary_ceremony_attendance')).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0555-CEREMONY-ATTENDANCE-AC-001 Attendance is marked only from permitted evidence and corrected by append', async () => {
    const g = graduationWorld();
    const ceremony = await g.publishCeremony();
    const award = g.seedAward(1);
    const reg = await g.register(ceremony.id, award.id);
    const mark = (
      over: Record<string, unknown> = {},
      ceremonyId = ceremony.id,
    ) =>
      g.attendance.record(g.w.actor, ceremonyId, {
        organization_id: SCHOOL,
        registration_id: reg.id,
        status: 'PRESENT',
        checkin_evidence_ref: 'scan-001',
        intent_id: 'intent-attend-1',
        ...over,
      } as never);
    // Registration alone never marks attendance (and not before the ceremony begins).
    expect(g.w.db.rows('tertiary_ceremony_attendance')).toHaveLength(0);
    await expect(mark()).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_STATE_CONFLICT),
    );
    jest
      .spyOn(tertiaryClock, 'now')
      .mockReturnValue(new Date('2026-07-01T09:30:00Z'));
    // Wrong ceremony, unknown participant, another school: denied.
    const other = await g.publishCeremony({
      ceremony_key: 'other-ceremony',
      intent_id: 'intent-ceremony-other',
      interval_start: new Date('2026-08-01T09:00:00Z'),
      interval_end: new Date('2026-08-01T13:00:00Z'),
    });
    await expect(
      mark({ intent_id: 'intent-attend-w' }, other.id),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_NOT_FOUND));
    await expect(
      mark({ registration_id: UNKNOWN_ID, intent_id: 'intent-attend-u' }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_NOT_FOUND));
    await expect(
      g.attendance.record(actorFor([SIBLING_SCHOOL]), ceremony.id, {
        organization_id: SIBLING_SCHOOL,
        registration_id: reg.id,
        status: 'PRESENT',
        checkin_evidence_ref: 'scan-001',
        intent_id: 'intent-attend-s',
      } as never),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_NOT_FOUND));
    // Present only from the permitted check-in evidence, with the operator attributed.
    const first = await mark();
    expect(first).toMatchObject({
      status: 'PRESENT',
      version_no: 1,
      replayed: false,
    });
    expect(g.w.db.rows('tertiary_ceremony_attendance')[0]).toMatchObject({
      operator_id: ACTOR,
      checkin_evidence_ref: 'scan-001',
    });
    // A duplicate request returns the same decision.
    expect((await mark({ intent_id: 'intent-attend-dup' })).id).toBe(first.id);
    expect(g.w.db.rows('tertiary_ceremony_attendance')).toHaveLength(1);
    // Correction appends provenance without changing the award or certificate.
    const awardsBefore = JSON.stringify(g.w.db.rows('tertiary_awards'));
    const certsBefore = JSON.stringify(g.w.db.rows('tertiary_certificates'));
    const fixed = await mark({
      status: 'NOT_PRESENT',
      supersedes_id: first.id,
      correction_reason: 'Scanned the wrong gate',
      intent_id: 'intent-attend-2',
    });
    expect(fixed).toMatchObject({ version_no: 2, supersedes_id: first.id });
    expect(g.w.db.rows('tertiary_ceremony_attendance')).toHaveLength(2);
    expect(JSON.stringify(g.w.db.rows('tertiary_awards'))).toBe(awardsBefore);
    expect(JSON.stringify(g.w.db.rows('tertiary_certificates'))).toBe(
      certsBefore,
    );
  });

  it('BP-BLUEPRINT-0555-CERTIFICATE-AC-001 Certificate issuance replays to the same bytes and a corrected award supersedes by link', async () => {
    const g = graduationWorld();
    const v1 = g.seedAward(1);
    // A ceremony registration cannot issue a certificate.
    const ceremony = await g.publishCeremony();
    await g.register(ceremony.id, v1.id);
    expect(g.w.db.rows('tertiary_certificates')).toHaveLength(0);
    const original = await g.issue(v1.id);
    // A retry after response loss returns the same original bytes and issuer evidence.
    const retry = await g.issue(v1.id);
    expect(retry).toMatchObject({
      id: original.id,
      content_json: original.content_json,
      content_sha256: original.content_sha256,
      signature: original.signature,
      issuer_ref: 'issuer-ref-1',
      replayed: true,
    });
    expect(sha(original.content_json)).toBe(original.content_sha256);
    expect(g.signer.signs).toBe(1);
    // The scanned-seal and registration fields are not part of the signed bytes.
    expect(original.content_json).not.toMatch(/seal|registration/);
    // A corrected award source creates a linked superseding issue.
    const v2 = g.seedAward(1, {
      version_no: 2,
      supersedes_id: v1.id,
      awarded_on: new Date('2026-06-12T00:00:00Z'),
    });
    await expect(
      g.issue(v2.id, { intent_id: 'intent-cert-2' }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_STATE_CONFLICT));
    const next = await g.issue(v2.id, {
      intent_id: 'intent-cert-2',
      supersedes_id: original.id,
    });
    expect(next).toMatchObject({
      award_version_no: 2,
      supersedes_id: original.id,
    });
    const rows = g.w.db.rows('tertiary_certificates');
    expect(rows).toHaveLength(2);
    expect(rows[0].content_json).toBe(original.content_json);
    expect(
      (await g.verification.verify(TENANT, SCHOOL, original.content_sha256))
        .result,
    ).toBe('superseded');
    expect(
      (await g.verification.verify(TENANT, SCHOOL, next.content_sha256)).result,
    ).toBe('valid');
  });

  it('BP-BLUEPRINT-0556-AC-001 Reinstatement revalidates the changed catalogue and consequences', async () => {
    // The programme was withdrawn from the catalogue: refused with the exact reason, not toggled.
    const withdrawn = deferralWorld();
    const d0 = await withdrawn.defer();
    withdrawn.w.db.rows('tertiary_programme_offerings')[0].status = 'withdrawn';
    await expect(withdrawn.reinstate(d0.id)).rejects.toMatchObject({
      response: {
        code: ErrorCode.TERTIARY_REINSTATEMENT_REFUSED,
        details: { reasons: ['programme_withdrawn'] },
      },
    });
    expect(await withdrawn.status()).toMatchObject({ state: 'DEFERRED' });

    // Prerequisites are revalidated against the current programme policy.
    const s = deferralWorld();
    const d = await s.defer();
    await expect(
      s.reinstate(d.id, {
        satisfied_prerequisites: [],
        intent_id: 'intent-reinstate-0',
      }),
    ).rejects.toMatchObject({
      response: { details: { reasons: ['prerequisites_unmet'] } },
    });
    // The deferral policy changed since the deferral: current consequences apply.
    s.w.db
      .rows('tertiary_policy_versions')
      .find((p) => p.policy_kind === 'deferral')!.status = 'superseded';
    s.w.db.seed('tertiary_policy_versions', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      policy_kind: 'deferral',
      version_no: 2,
      status: 'published',
      body: {
        ...POLICY_BODIES.deferral,
        consequences: { academic: 'a2', fee: 'f2', access: 'x2', return: 'r2' },
      },
      published_by: ACTOR,
      intent_id: 'intent-deferral-v2',
    });
    const r = await s.reinstate(d.id);
    expect(r).toMatchObject({
      kind: 'REINSTATEMENT',
      outcome: 'APPROVED',
      version_no: 2,
      supersedes_id: d.id,
      effective_from: '2027-01-10',
    });
    const stored = s.w.db.rows('tertiary_deferral_decisions')[1];
    expect(stored.revalidation).toMatchObject({
      offering_status: 'published',
      policy_changed: true,
      prerequisites_required: ['PRE-ONE'],
    });
    expect(stored.consequences).toMatchObject({ return: 'r2' });
    // Provenance: the deferral itself is immutable; the reinstatement replays.
    expect(s.w.db.rows('tertiary_deferral_decisions')[0].outcome).toBe(
      'APPROVED',
    );
    expect((await s.reinstate(d.id)).id).toBe(r.id);
    expect(await s.status()).toMatchObject({ state: 'ACTIVE' });
    // Only a current decision of this school counts; a title or unknown record issues nothing.
    // A fresh intent: reusing intent-reinstate-1 for another record is an
    // idempotency-key conflict, decided before the lookup.
    await expect(
      s.reinstate(UNKNOWN_ID, { intent_id: 'intent-reinstate-unknown' }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_NOT_FOUND));
  });
});
