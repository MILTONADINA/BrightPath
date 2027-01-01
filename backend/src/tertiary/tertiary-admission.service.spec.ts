import { seedLearner, learnerId } from './programme-enrolment.spec-helper';
import { createHash } from 'node:crypto';
import { ErrorCode } from '../common/errors/error-codes';
import { TertiaryAdmissionDecisionService } from './tertiary-admission-decision.service';
import { TertiaryAdmissionService } from './tertiary-admission.service';
import { TertiaryEquivalencyService } from './tertiary-equivalency.service';
import { TertiaryOfferResponseService } from './tertiary-offer-response.service';
import {
  admissionDecisionAllowed,
  equivalencyValid,
  reviewerPacketEvidence,
  REVIEWER_PACKET_FIELDS,
} from './tertiary-admission-rules.helper';
import { tertiaryClock } from './tertiary-db.helper';
import {
  ACTOR,
  APPLICANT_USER,
  REVIEWER,
  SCHOOL,
  SIBLING_SCHOOL,
  actorFor,
  makeWorld,
} from './tertiary.spec-helper';

const NOW = new Date('2026-06-15T10:00:00Z');
const hash = (s: string) => createHash('sha256').update(s).digest('hex');
const CERT = hash('certificate-bytes');
const code = (c: ErrorCode) => ({ response: { code: c } });

async function setup(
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
  const decide = (over: Record<string, unknown> = {}, who = w.actor) =>
    decisions.record(who, submitted.id, {
      organization_id: SCHOOL,
      base_version: 1,
      outcome: 'OFFER',
      reason: 'Meets the published criteria',
      criteria_version_id: programme.id,
      reviewed_evidence_ids: ['ev-1'],
      intent_id: 'intent-decision-1',
      ...over,
    } as never);
  return {
    w,
    programme,
    offering,
    admission,
    decisions,
    offers,
    equivalency,
    submitted,
    decide,
  };
}

describe('FR-002 / US-84.2 BP-BLUEPRINT-0546-001: conflict-checked admission review', () => {
  beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW));
  afterEach(() => jest.restoreAllMocks());

  it('FR-002: the reviewer packet carries only allowlisted evidence fields - the rest is absent, not masked', async () => {
    const { w, admission, submitted } = await setup();
    const packet = await admission.packet(w.actor, submitted.id, {
      organization_id: SCHOOL,
    });
    const fields = Object.keys(packet.evidence[0].fields);
    expect(fields.sort()).toEqual(['credential_type', 'issuer']);
    expect(JSON.stringify(packet)).not.toContain('SECRET-ID');
    expect(JSON.stringify(packet)).not.toContain('private');
    expect(packet).not.toHaveProperty('applicant_user_id');
    expect(packet).not.toHaveProperty('declared_conflict_user_ids');
    for (const f of fields)
      expect(REVIEWER_PACKET_FIELDS as readonly string[]).toContain(f);
    expect(
      reviewerPacketEvidence([
        {
          evidence_id: 'x',
          kind: 'k',
          sha256: CERT,
          fields: { passport: '1', issuer: 'I' },
        },
      ])[0].fields,
    ).toEqual({ issuer: 'I' });
  });

  it('FR-002: a conflicted reviewer sees the banner and no evidence, and cannot decide; the refusal is audited and nothing is written', async () => {
    const { w, admission, submitted, decide } = await setup({
      applicant_user_id: ACTOR,
    });
    const packet = await admission.packet(w.actor, submitted.id, {
      organization_id: SCHOOL,
    });
    expect(packet).toMatchObject({ reviewer_conflicted: true, evidence: [] });
    await expect(decide()).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_CONFLICT_OF_INTEREST),
    );
    expect(w.db.rows('tertiary_admission_decisions')).toHaveLength(0);
    expect(w.db.rows('tertiary_admission_cases')[0]).toMatchObject({
      status: 'SUBMITTED',
      version: 1,
    });
    expect(JSON.stringify(w.db.auditCalls)).toContain('conflict_of_interest');
  });

  it('FR-002: a declared relative of the applicant is conflicted; another reviewer is not (reassignment)', async () => {
    const { w, decide } = await setup({ declared_conflict_user_ids: [ACTOR] });
    await expect(decide()).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_CONFLICT_OF_INTEREST),
    );
    const other = { ...w.actor, actorId: REVIEWER };
    expect(
      await decide({ intent_id: 'intent-decision-reassigned' }, other),
    ).toMatchObject({ outcome: 'OFFER' });
  });

  it('SC-003 FR-002: a score-only decision is refused and no opaque score ever decides', async () => {
    const { w, decide } = await setup();
    await expect(
      decide({ reviewed_evidence_ids: [], assessment_score: 87654 }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_SCORE_ONLY_REFUSED));
    // With reviewed evidence the score is still not an input to the outcome.
    const accepted = await decide({
      outcome: 'REFUSE',
      assessment_score: 87654,
      intent_id: 'intent-decision-2',
    });
    expect(accepted.outcome).toBe('REFUSE');
    expect(w.db.rows('tertiary_admission_decisions')).toHaveLength(1);
    expect(
      JSON.stringify(w.db.rows('tertiary_admission_decisions')),
    ).not.toContain('87654');
  });

  it('FR-002: a decision citing evidence the application does not hold is refused', async () => {
    const { decide } = await setup();
    await expect(
      decide({ reviewed_evidence_ids: ['ev-unknown'] }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_EVIDENCE_INVALID));
  });

  it('FR-002: admissionDecisionAllowed is pure and conflict outranks everything', () => {
    const state = {
      evidenceStatus: 'VALID',
      evidence: [{ evidence_id: 'e', kind: 'k', sha256: CERT, fields: {} }],
      equivalencyOutcome: null,
    };
    const input = {
      outcome: 'OFFER' as const,
      reason: 'r',
      reviewedEvidenceIds: ['e'],
    };
    expect(
      admissionDecisionAllowed(input, { conflict: 'applicant' }, state),
    ).toEqual({ ok: false, code: 'conflict', reason: 'applicant' });
    expect(admissionDecisionAllowed(input, { conflict: null }, state)).toEqual({
      ok: true,
    });
    expect(
      admissionDecisionAllowed(
        input,
        { conflict: null },
        { ...state, equivalencyOutcome: 'PENDING' },
      ),
    ).toMatchObject({ ok: false, convertTo: 'REQUEST_EVIDENCE' });
  });

  it('FR-002: the review uses the exact current programme criteria - a stale or missing policy refuses naming it', async () => {
    const { w, decide } = await setup();
    await expect(
      decide({ criteria_version_id: 'a-previous-version' }),
    ).rejects.toMatchObject({
      response: {
        code: ErrorCode.TERTIARY_POLICY_STALE,
        details: { policy: 'programme' },
      },
    });
    w.db.rows('tertiary_policy_versions').splice(0);
    await expect(decide()).rejects.toMatchObject({
      response: { code: ErrorCode.TERTIARY_POLICY_MISSING },
    });
  });
});

describe('FR-003 / US-84.2 BP-BLUEPRINT-0546-001: decision record, offer response and lost response', () => {
  beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW));
  afterEach(() => jest.restoreAllMocks());

  it('FR-003: a valid decision retains reason, notice, expiry and appeal window from the approved policy', async () => {
    const { w, decide } = await setup();
    const d = await decide();
    expect(d).toMatchObject({
      outcome: 'OFFER',
      base_version: 1,
      replayed: false,
    });
    expect(d.notice_ref).toMatch(/^notice-/);
    expect(d.appeal_until).toBe('2026-06-28T10:00:00.000Z'); // policy appeal_window_days = 13
    expect(d.offer_expires_at).toBe('2026-06-26T10:00:00.000Z'); // policy offer_validity_days = 11
    expect(w.db.rows('tertiary_admission_cases')[0]).toMatchObject({
      status: 'OFFERED',
      version: 2,
    });
    expect(
      w.db.auditCalls.some(
        (c) =>
          c.opts?.tx !== undefined &&
          c.params.resourceType === 'tertiary_admission_decision',
      ),
    ).toBe(true);
  });

  it('FR-003: invalid evidence refuses the offer and retains a reasoned request-for-evidence outcome', async () => {
    const { w, decide } = await setup();
    w.db.rows('tertiary_admission_cases')[0].evidence_status = 'INVALIDATED';
    const d = await decide();
    expect(d.outcome).toBe('REQUEST_EVIDENCE');
    const stored = w.db.rows('tertiary_admission_decisions')[0];
    expect(stored.reason).toContain('Requested outcome OFFER refused');
    expect(w.db.rows('tertiary_admission_cases')[0].status).toBe(
      'EVIDENCE_REQUESTED',
    );
  });

  it('FR-003: decisions replay by intent, refuse a different request on the same intent and a stale base version', async () => {
    const { decide } = await setup();
    const first = await decide();
    expect((await decide()).id).toBe(first.id);
    await expect(
      decide({ reason: 'A different reason' }),
    ).rejects.toMatchObject(
      code(ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST),
    );
    await expect(
      decide({ intent_id: 'intent-decision-stale' }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_STATE_CONFLICT));
  });

  it('US-84.2: the offer response replays idempotently after a lost response and creates no enrolment or payment', async () => {
    const { w, decide, offers } = await setup();
    const offer = await decide();
    const respond = (over: Record<string, unknown> = {}) =>
      offers.respond(w.actor, offer.id, {
        organization_id: SCHOOL,
        response: 'ACCEPT',
        offer_version: 1,
        applicant_ref: learnerId(1),
        intent_id: 'intent-offer-accept-1',
        ...over,
      } as never);
    const first = await respond();
    const retry = await respond();
    expect(retry).toMatchObject({ id: first.id, replayed: true });
    expect(w.db.rows('tertiary_offer_responses')).toHaveLength(1);
    expect(w.db.rows('tertiary_admission_cases')[0].status).toBe(
      'OFFER_ACCEPTED',
    );
    expect(w.db.rows('tertiary_enrolments')).toHaveLength(0);
    // A second, different intent cannot add a second response to the same offer.
    await expect(
      respond({ response: 'DECLINE', intent_id: 'intent-offer-decline-2' }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_STATE_CONFLICT));
    await expect(respond({ response: 'DECLINE' })).rejects.toMatchObject(
      code(ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST),
    );
  });

  it('FR-003: another applicant, a wrong offer version or a wrong school cannot answer the offer', async () => {
    const { w, decide, offers } = await setup();
    const offer = await decide();
    const base = {
      organization_id: SCHOOL,
      response: 'ACCEPT',
      offer_version: 1,
      applicant_ref: learnerId(1),
      intent_id: 'intent-offer-x',
    } as const;
    await expect(
      offers.respond(w.actor, offer.id, {
        ...base,
        applicant_ref: 'someone-else',
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_NOT_FOUND));
    await expect(
      offers.respond(w.actor, offer.id, { ...base, offer_version: 2 }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_STATE_CONFLICT));
    await expect(
      offers.respond(actorFor([SIBLING_SCHOOL]), offer.id, {
        ...base,
        organization_id: SIBLING_SCHOOL,
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_NOT_FOUND));
  });

  it('FR-003: a response after the offer expired is refused with the expiry code and the offer can be reissued', async () => {
    const { w, decide, offers, decisions, programme } = await setup();
    const offer = await decide();
    jest
      .spyOn(tertiaryClock, 'now')
      .mockReturnValue(new Date('2026-06-26T10:00:00Z')); // exactly the expiry instant
    await expect(
      offers.respond(w.actor, offer.id, {
        organization_id: SCHOOL,
        response: 'ACCEPT',
        offer_version: 1,
        applicant_ref: learnerId(1),
        intent_id: 'intent-offer-late',
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_OFFER_EXPIRED));
    expect(w.db.rows('tertiary_admission_cases')[0]).toMatchObject({
      status: 'EXPIRED',
      version: 3,
    });
    expect(w.db.rows('tertiary_offer_responses')).toHaveLength(0);
    const reissued = await decisions.record(
      w.actor,
      w.db.rows('tertiary_admission_cases')[0].id as string,
      {
        organization_id: SCHOOL,
        base_version: 3,
        outcome: 'OFFER',
        reason: 'Reissued after expiry',
        criteria_version_id: programme.id,
        reviewed_evidence_ids: ['ev-1'],
        intent_id: 'intent-decision-reissue',
      },
    );
    expect(reissued.outcome).toBe('OFFER');
  });

  it('FR-003: a request for correction reopens review without enrolling anyone', async () => {
    const { w, decide, offers } = await setup();
    const offer = await decide();
    await offers.respond(w.actor, offer.id, {
      organization_id: SCHOOL,
      response: 'REQUEST_CORRECTION',
      offer_version: 1,
      applicant_ref: learnerId(1),
      intent_id: 'intent-offer-correct',
    });
    expect(w.db.rows('tertiary_admission_cases')[0].status).toBe(
      'UNDER_REVIEW',
    );
    expect(w.db.rows('tertiary_enrolments')).toHaveLength(0);
  });
});

describe('FR-004 / US-84.3 BP-BLUEPRINT-0546-EQUIVALENCY-001: credential equivalency', () => {
  beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW));
  afterEach(() => jest.restoreAllMocks());

  const decideEquivalency = (
    s: Awaited<ReturnType<typeof setup>>,
    over: Record<string, unknown> = {},
  ) =>
    s.equivalency.decide(s.w.actor, {
      organization_id: SCHOOL,
      case_id: s.submitted.id,
      credential_hash: CERT,
      credential_state: 'VERIFIED',
      criteria_version_id: s.programme.id,
      outcome: 'EQUIVALENT',
      safe_reason: 'Meets the programme criteria',
      intent_id: 'intent-equivalency-1',
      ...over,
    } as never);

  it('US-84.3: a verified credential from the exact evidence is found equivalent', async () => {
    const s = await setup();
    expect(await decideEquivalency(s)).toMatchObject({
      outcome: 'EQUIVALENT',
      version_no: 1,
      supersedes_id: null,
    });
    expect(s.w.db.rows('tertiary_admission_cases')[0].evidence_status).toBe(
      'VALID',
    );
    expect(
      equivalencyValid(
        { credential_hash: CERT, credential_state: 'VERIFIED' },
        { caseEvidenceHashes: [CERT] },
      ),
    ).toBe(true);
  });

  it.each(['STALE', 'DISPUTED', 'SUBSTITUTED'])(
    'FR-004: %s evidence cannot be found equivalent; it stays pending or refused with a safe reason',
    async (state) => {
      const s = await setup();
      await expect(
        decideEquivalency(s, { credential_state: state }),
      ).rejects.toMatchObject(code(ErrorCode.TERTIARY_EVIDENCE_INVALID));
      const pending = await decideEquivalency(s, {
        credential_state: state,
        outcome: 'PENDING',
        safe_reason: 'Awaiting a fresh verification',
        intent_id: 'intent-equivalency-p',
      });
      expect(pending.outcome).toBe('PENDING');
      expect(s.w.db.rows('tertiary_admission_cases')[0].evidence_status).toBe(
        'INVALIDATED',
      );
    },
  );

  it('FR-004: a credential hash that is not in the application evidence (substituted bytes) is refused', async () => {
    const s = await setup();
    await expect(
      decideEquivalency(s, { credential_hash: hash('another-file') }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_EVIDENCE_INVALID));
    expect(s.w.db.rows('tertiary_equivalency_decisions')).toHaveLength(0);
  });

  it('US-84.3: a correction appends a new version, supersedes the latest and invalidates dependent admission evidence', async () => {
    const s = await setup();
    const first = await decideEquivalency(s);
    // Offers are possible while the evidence is valid...
    await expect(
      decideEquivalency(s, {
        outcome: 'REFUSED',
        credential_state: 'DISPUTED',
        safe_reason: 'Issuer disputes it',
        intent_id: 'intent-equivalency-2',
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_STATE_CONFLICT)); // must name the latest decision
    const corrected = await decideEquivalency(s, {
      outcome: 'REFUSED',
      credential_state: 'DISPUTED',
      safe_reason: 'Issuer disputes it',
      supersedes_id: first.id,
      intent_id: 'intent-equivalency-2',
    });
    expect(corrected).toMatchObject({ version_no: 2, supersedes_id: first.id });
    expect(s.w.db.rows('tertiary_equivalency_decisions')).toHaveLength(2); // append-only
    expect(s.w.db.rows('tertiary_admission_cases')[0].evidence_status).toBe(
      'INVALIDATED',
    );
    // ...and the dependent offer is then refused into a request for evidence.
    const offer = await s.decide();
    expect(offer.outcome).toBe('REQUEST_EVIDENCE');
  });

  it('FR-004: after enrolment a correction raises a linked correction instead of invalidating', async () => {
    const s = await setup();
    s.w.db.seed('tertiary_enrolments', {
      tenant_id: s.w.ctx.tenantId,
      organization_id: SCHOOL,
      case_id: s.submitted.id,
      learner_ref: 'l',
      state: 'COMMITTED',
      enrolled_by: ACTOR,
      intent_id: 'intent-enrol-seed',
    });
    await decideEquivalency(s, {
      outcome: 'REFUSED',
      credential_state: 'DISPUTED',
      safe_reason: 'Disputed',
    });
    expect(s.w.db.rows('tertiary_admission_cases')[0].evidence_status).toBe(
      'CORRECTION_RAISED',
    );
  });

  it('FR-004: equivalency replays by intent and is scoped to the school', async () => {
    const s = await setup();
    const a = await decideEquivalency(s);
    expect((await decideEquivalency(s)).id).toBe(a.id);
    await expect(
      decideEquivalency(s, { safe_reason: 'Other words' }),
    ).rejects.toMatchObject(
      code(ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST),
    );
    await expect(
      s.equivalency.decide(actorFor([SIBLING_SCHOOL]), {
        organization_id: SIBLING_SCHOOL,
        case_id: s.submitted.id,
        credential_hash: CERT,
        credential_state: 'VERIFIED',
        criteria_version_id: s.programme.id,
        outcome: 'EQUIVALENT',
        safe_reason: 'x',
        intent_id: 'intent-equivalency-x',
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_POLICY_MISSING)); // sibling school has no policy; never this school's
    expect(APPLICANT_USER).toBeDefined();
  });
});
