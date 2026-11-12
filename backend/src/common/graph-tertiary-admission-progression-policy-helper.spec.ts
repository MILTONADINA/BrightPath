import { createHash } from 'node:crypto';
import * as policy from './graph-tertiary-admission-progression-policy-helper';
import type {
  AwardPolicyBody,
  CertificateContentFacts,
  CourseResult,
  TertiaryPolicyKind,
  TertiaryProfile,
  TertiaryTransition,
} from './graph-tertiary-admission-progression-policy-helper';

/**
 * BPB-TERTIARY-ADMISSION-PROGRESSION D2 anchors (feature 84 Test Coverage Map):
 * one case per acceptance criterion, asserting the Gherkin behaviour through
 * the pure policy functions the services run. No Prisma, no Nest, no clock.
 */

const NOW = new Date('2026-06-15T10:00:00Z');
const LATER = new Date('2026-07-01T09:00:00Z');
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const CERT = sha('certificate-bytes');

function profileWith(
  kinds: readonly TertiaryPolicyKind[],
  status: 'published' | 'superseded' = 'published',
): TertiaryProfile {
  return Object.fromEntries(
    kinds.map((k) => [k, { id: `id-${k}`, version_no: 1, status, body: {} }]),
  ) as TertiaryProfile;
}

const AWARD: AwardPolicyBody = {
  scale_version: 'scale-v3',
  rounding_version: 'round-v2',
  rounding_mode: 'half_up',
  decimals: 1,
  repeat_treatment: 'latest',
  boundaries: [
    { class_code: 'PASS', min: '41.5' },
    { class_code: 'MERIT', min: '58.5' },
    { class_code: 'DISTINCTION', min: '71.5' },
  ],
};

const result = (
  course_ref: string,
  attempt_no: number,
  score: string,
  over: Partial<CourseResult> = {},
): CourseResult => ({
  course_ref,
  attempt_no,
  score,
  weight: '1',
  scale_version: 'scale-v3',
  rounding_version: 'round-v2',
  ...over,
});

const certificateFacts = (
  over: Partial<CertificateContentFacts> = {},
): CertificateContentFacts => ({
  award_id: 'award-1',
  award_version_no: 1,
  award_ref: 'BSC-1',
  learner_ref: 'learner-1',
  awarded_on: '2026-06-10',
  class_code: 'MERIT',
  issuer_ref: 'issuer-ref-1',
  supersedes_certificate_id: null,
  ...over,
});

const issued = (facts: CertificateContentFacts) => {
  const content_json = policy.certificateContent(facts);
  return {
    content_json,
    content_sha256: sha(content_json),
    award_version_no: facts.award_version_no,
    awarded_on: facts.awarded_on,
  };
};

const ceremony = {
  status: 'published',
  audience: 'class-2026',
  capacity: 2,
  reserved_count: 0,
  interval_start: LATER,
};
const participant = {
  audience: 'class-2026',
  requestedAudience: 'class-2026',
};

describe('BPB-TERTIARY-ADMISSION-PROGRESSION policy', () => {
  it('BP-BLUEPRINT-0544-AC-001 Missing or stale tertiary policy refuses the dependent transition naming the policy', () => {
    // Coverage validation: removing a standalone id cannot hide inside a family label.
    const all = Object.values(policy.TERTIARY_STANDALONE_IDS);
    expect(policy.validateReconciliationCoverage(all)).toEqual({
      ok: true,
      missing: [],
    });
    for (const removed of all) {
      const verdict = policy.validateReconciliationCoverage([
        ...all.filter((id) => id !== removed),
        'BP-BLUEPRINT-TERTIARY-FAMILY',
      ]);
      expect(verdict).toEqual({ ok: false, missing: [removed] });
    }
    // Each of the seven named policies, omitted independently, refuses a dependent transition naming it.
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
      const needed = policy.TERTIARY_TRANSITIONS[transition];
      expect(
        policy.policyForTransition(
          transition,
          profileWith(needed.filter((k) => k !== omitted)),
        ),
      ).toEqual({ ok: false, reason: 'missing', policy: omitted });
      // A stale (no longer current) supplied version also names the policy.
      expect(
        policy.policyForTransition(transition, profileWith(needed), {
          [omitted]: 'old-version-id',
        }),
      ).toEqual({ ok: false, reason: 'stale', policy: omitted });
    }
    // No replacement: a superseded policy, or an empty profile, never stands in.
    for (const transition of Object.keys(
      policy.TERTIARY_TRANSITIONS,
    ) as TertiaryTransition[]) {
      const needed = policy.TERTIARY_TRANSITIONS[transition];
      expect(policy.policyForTransition(transition, {})).toEqual({
        ok: false,
        reason: 'missing',
        policy: needed[0],
      });
      expect(
        policy.policyForTransition(
          transition,
          profileWith(needed, 'superseded'),
        ),
      ).toMatchObject({ ok: false, reason: 'missing' });
      expect(
        policy.policyForTransition(transition, profileWith(needed)),
      ).toMatchObject({ ok: true });
    }
  });

  it('BP-BLUEPRINT-0546-AC-001 Conflicted reviewer and invalid evidence are refused while the offer response is lost', () => {
    const evidence = [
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
    ];
    const valid = {
      evidenceStatus: 'VALID',
      evidence,
      equivalencyOutcome: null,
    };
    const offer = {
      outcome: 'OFFER' as const,
      reason: 'Meets the published criteria',
      reviewedEvidenceIds: ['ev-1'],
    };
    const conflictCase = {
      applicant_user_id: 'reviewer-1',
      declared_conflict_user_ids: ['reviewer-2'],
    };
    // A conflicted reviewer is refused, and conflict outranks every other check.
    expect(policy.reviewerConflict(conflictCase, 'reviewer-1')).toBe(
      'applicant',
    );
    expect(policy.reviewerConflict(conflictCase, 'reviewer-2')).toBe(
      'declared_relationship',
    );
    expect(policy.reviewerConflict(conflictCase, 'reviewer-3')).toBeNull();
    expect(
      policy.admissionDecisionAllowed(
        offer,
        { conflict: 'applicant' },
        { ...valid, evidenceStatus: 'INVALIDATED' },
      ),
    ).toEqual({ ok: false, code: 'conflict', reason: 'applicant' });
    // Invalid qualification evidence refuses the offer and retains a request-for-evidence outcome.
    expect(
      policy.admissionDecisionAllowed(
        offer,
        { conflict: null },
        { ...valid, evidenceStatus: 'INVALIDATED' },
      ),
    ).toEqual({
      ok: false,
      code: 'evidence_invalid',
      convertTo: 'REQUEST_EVIDENCE',
    });
    // Evidence the application does not hold is never permitted evidence.
    expect(
      policy.admissionDecisionAllowed(
        { ...offer, reviewedEvidenceIds: ['ev-unknown'] },
        { conflict: null },
        valid,
      ),
    ).toEqual({ ok: false, code: 'evidence_invalid' });
    // An opaque score cannot admit, reject or place.
    for (const outcome of ['OFFER', 'REFUSE', 'WAITLIST'] as const) {
      expect(
        policy.admissionDecisionAllowed(
          {
            outcome,
            reason: 'score',
            reviewedEvidenceIds: [],
            assessmentScore: 99,
          },
          { conflict: null },
          valid,
        ),
      ).toEqual({ ok: false, code: 'score_only' });
    }
    // Unauthorised document fields are absent from the reviewer packet, not masked.
    const packet = policy.reviewerPacketEvidence(evidence);
    expect(Object.keys(packet[0].fields).sort()).toEqual([
      'credential_type',
      'issuer',
    ]);
    expect(JSON.stringify(packet)).not.toMatch(/SECRET-ID|private/);
    for (const f of Object.keys(packet[0].fields))
      expect(policy.REVIEWER_PACKET_FIELDS as readonly string[]).toContain(f);
    // A current, unconflicted reviewer over the exact evidence with a reason may decide.
    expect(
      policy.admissionDecisionAllowed(offer, { conflict: null }, valid),
    ).toEqual({ ok: true });
    // A refusal needs no usable evidence but still names the reviewed evidence.
    expect(
      policy.admissionDecisionAllowed(
        { ...offer, outcome: 'REFUSE' },
        { conflict: null },
        { ...valid, evidenceStatus: 'INVALIDATED' },
      ),
    ).toEqual({ ok: true });
  });

  it('BP-BLUEPRINT-0546-EQUIVALENCY-AC-001 Equivalency decision from exact provenance; stale or substituted evidence stays pending', () => {
    const rule = { caseEvidenceHashes: [CERT] };
    expect(
      policy.equivalencyValid(
        { credential_hash: CERT, credential_state: 'VERIFIED' },
        rule,
      ),
    ).toBe(true);
    for (const state of ['STALE', 'DISPUTED', 'SUBSTITUTED']) {
      expect(
        policy.equivalencyValid(
          { credential_hash: CERT, credential_state: state },
          rule,
        ),
      ).toBe(false);
    }
    // Bytes that are not the exact application evidence are substituted, whatever their state.
    expect(
      policy.equivalencyValid(
        { credential_hash: sha('another-file'), credential_state: 'VERIFIED' },
        rule,
      ),
    ).toBe(false);
    // A correction that refuses or leaves pending invalidates dependent admission evidence.
    const base = {
      evidenceStatus: 'VALID',
      evidence: [{ evidence_id: 'ev-1', kind: 'k', sha256: CERT, fields: {} }],
    };
    expect(
      policy.evidenceUsable({ ...base, equivalencyOutcome: 'EQUIVALENT' }),
    ).toBe(true);
    for (const outcome of ['REFUSED', 'PENDING']) {
      expect(
        policy.evidenceUsable({ ...base, equivalencyOutcome: outcome }),
      ).toBe(false);
      expect(
        policy.admissionDecisionAllowed(
          { outcome: 'OFFER', reason: 'r', reviewedEvidenceIds: ['ev-1'] },
          { conflict: null },
          { ...base, equivalencyOutcome: outcome },
        ),
      ).toMatchObject({ ok: false, convertTo: 'REQUEST_EVIDENCE' });
    }
  });

  it('BP-BLUEPRINT-0546-INQUIRY-AC-001 Intended applicant reads a published offering; other audiences get nothing', () => {
    const published = {
      status: 'published',
      audience: 'cohort-a',
      published_from: new Date('2026-01-01T00:00:00Z'),
      published_to: null,
    };
    expect(policy.inquiryVisible(published, 'cohort-a', NOW)).toBe(true);
    expect(
      policy.inquiryVisible(
        { ...published, status: 'withdrawn' },
        'cohort-a',
        NOW,
      ),
    ).toBe(false);
    expect(
      policy.inquiryVisible(
        { ...published, published_to: new Date('2026-06-01T00:00:00Z') },
        'cohort-a',
        NOW,
      ),
    ).toBe(false);
    // Half-open: the end instant is already expired; the start instant is visible.
    expect(
      policy.inquiryVisible(
        { ...published, published_to: NOW },
        'cohort-a',
        NOW,
      ),
    ).toBe(false);
    expect(
      policy.inquiryVisible(
        { ...published, published_from: NOW },
        'cohort-a',
        NOW,
      ),
    ).toBe(true);
    expect(
      policy.inquiryVisible(
        { ...published, published_from: LATER },
        'cohort-a',
        NOW,
      ),
    ).toBe(false);
    expect(policy.inquiryVisible(published, 'cohort-b', NOW)).toBe(false);
    // The visibility verdict is a boolean only: it carries no applicant identity
    // and its inputs name no applicant, so browsing can create no grant.
    expect(policy.inquiryVisible.length).toBe(3);
  });

  it('BP-BLUEPRINT-0546-WAITLIST-AC-001 Two workers observe one released place and one bounded offer is issued', () => {
    const p = (rank: number, at: string, state = 'WAITING') => ({
      priority_rank: rank,
      created_at: new Date(at),
      state,
    });
    const positions = [
      p(2, '2026-01-01T00:00:00Z'),
      p(1, '2026-02-01T00:00:00Z'),
      p(3, '2025-01-01T00:00:00Z'),
    ];
    // Both workers see the same snapshot and choose the same position under the rule.
    const workerA = policy.nextWaitlistPosition(positions, 'rank_order');
    const workerB = policy.nextWaitlistPosition(positions, 'rank_order');
    expect(workerA).toBe(workerB);
    expect(workerA?.priority_rank).toBe(1);
    expect(
      policy.nextWaitlistPosition(positions, 'application_order')
        ?.priority_rank,
    ).toBe(3);
    // At most one current bounded offer per position; none without a bound.
    const bound = { offer_expiry_minutes: 90 };
    expect(
      policy.waitlistOfferCount({ state: 'WAITING', current_offers: 0 }, bound),
    ).toBe(1);
    expect(
      policy.waitlistOfferCount({ state: 'WAITING', current_offers: 1 }, bound),
    ).toBe(0);
    expect(
      policy.waitlistOfferCount(
        { state: 'WAITING', current_offers: 0 },
        { offer_expiry_minutes: 0 },
      ),
    ).toBe(0);
    // An offered, enrolled or withdrawn position gets no second offer and is never skipped into.
    for (const state of ['OFFERED', 'ENROLLED', 'WITHDRAWN']) {
      expect(
        policy.waitlistOfferCount({ state, current_offers: 0 }, bound),
      ).toBe(0);
    }
    // An expired response that returns to WAITING keeps its own position; others are untouched.
    const afterExpiry = [
      p(1, '2026-02-01T00:00:00Z', 'WAITING'),
      p(2, '2026-01-01T00:00:00Z', 'WAITING'),
    ];
    expect(
      policy.nextWaitlistPosition(afterExpiry, 'rank_order')?.priority_rank,
    ).toBe(1);
    expect(
      policy.nextWaitlistPosition(
        [p(1, '2026-01-01T00:00:00Z', 'ENROLLED')],
        'rank_order',
      ),
    ).toBeNull();
  });

  it('BP-BLUEPRINT-0547-AC-001 Concurrent admission numbers stay unique and encode no mutable attribute', () => {
    const format = {
      namespace: 'ABC',
      include_year: true,
      sequence_pad: 6,
      separator: '/',
    };
    // Allocation happens only after the exact enrolment committed, in an approved format.
    expect(
      policy.admissionIdentifierAllowed({ state: 'COMMITTED' }, format),
    ).toBe(true);
    expect(
      policy.admissionIdentifierAllowed({ state: 'PENDING' }, format),
    ).toBe(false);
    expect(policy.admissionIdentifierAllowed(null, format)).toBe(false);
    expect(
      policy.admissionIdentifierAllowed({ state: 'COMMITTED' }, null),
    ).toBe(false);
    // Distinct sequences give distinct identifiers; the same inputs replay the same identifier.
    const ids = Array.from({ length: 50 }, (_, n) =>
      policy.formatAdmissionIdentifier(format, n + 1, 2026),
    );
    expect(new Set(ids).size).toBe(50);
    expect(policy.formatAdmissionIdentifier(format, 7, 2026)).toBe(
      'ABC/2026/000007',
    );
    expect(policy.formatAdmissionIdentifier(format, 7, 2026)).toBe(
      policy.formatAdmissionIdentifier(format, 7, 2026),
    );
    // Structurally no learner attribute can reach the identifier.
    expect(policy.formatAdmissionIdentifier.length).toBe(3);
    for (const id of ids) expect(id).toMatch(/^ABC\/2026\/\d{6}$/);
  });

  it('BP-BLUEPRINT-0550-AC-001 GPA below a sample threshold creates no sanction without a standing rule and receipt', () => {
    const rule = {
      calculation_version: 'calc-v7',
      outcomes: {
        STANDING: ['IN_GOOD_STANDING'],
        PROBATION: ['SUPPORT_INTERVAL'],
      },
    };
    const evidence = {
      calculation_version: 'calc-v7',
      calculated_value: '1.37',
      source_ref: 'calc-run-1',
    };
    const probation = { kind: 'PROBATION', outcome_code: 'SUPPORT_INTERVAL' };
    // A low GPA with no rule creates no probation, reduced load or discontinuation.
    for (const decision of [
      probation,
      { kind: 'REDUCED_LOAD', outcome_code: 'REDUCED_LOAD' },
      { kind: 'DISCONTINUATION', outcome_code: 'DISCONTINUED' },
    ]) {
      expect(
        policy.standingDecisionAllowed(
          null,
          { ...evidence, calculated_value: '0.5' },
          decision,
        ),
      ).toEqual({ ok: false, code: 'policy_missing' });
    }
    // Without the decision receipt (calculated evidence) nothing is decided.
    expect(policy.standingDecisionAllowed(rule, null, probation)).toEqual({
      ok: false,
      code: 'evidence_incomplete',
    });
    expect(
      policy.standingDecisionAllowed(
        rule,
        { ...evidence, source_ref: ' ' },
        probation,
      ),
    ).toEqual({ ok: false, code: 'evidence_incomplete' });
    expect(
      policy.standingDecisionAllowed(
        rule,
        { ...evidence, calculation_version: 'calc-v6' },
        probation,
      ),
    ).toEqual({ ok: false, code: 'calculation_mismatch' });
    // Discontinuation is not an outcome of the standing rule: it needs its own authority.
    expect(
      policy.standingDecisionAllowed(rule, evidence, {
        kind: 'DISCONTINUATION',
        outcome_code: 'DISCONTINUED',
      }),
    ).toEqual({ ok: false, code: 'outcome_not_in_rule' });
    // With the rule and exact evidence one reasoned decision is permitted.
    expect(policy.standingDecisionAllowed(rule, evidence, probation)).toEqual({
      ok: true,
    });
  });

  it('BP-BLUEPRINT-0551-AC-001 Deferral with protected reasons exposes only minimal ordinary status', () => {
    const facts = {
      state: 'DEFERRED' as const,
      effective_from: '2026-07-01',
      effective_to: '2026-12-01',
      reason: 'Serious family illness (protected)',
      consequences: { academic: 'hold-place', fee: 'fees-suspended' },
    };
    const ordinary = policy.deferralVisibility(facts, {
      canReadProtected: false,
    });
    expect(ordinary).toEqual({
      state: 'DEFERRED',
      effective_from: '2026-07-01',
      effective_to: '2026-12-01',
    });
    expect(JSON.stringify(ordinary)).not.toMatch(/illness|fees-suspended/);
    expect(
      policy.deferralVisibility(facts, { canReadProtected: true }),
    ).toMatchObject({
      reason: facts.reason,
      consequences: facts.consequences,
    });
    // No default duration: the interval is explicit, positive and within the approved maximum.
    const approved = { max_interval_days: 400 };
    expect(
      policy.deferralIntervalAllowed('2026-07-01', '2026-12-01', approved),
    ).toBe(true);
    expect(
      policy.deferralIntervalAllowed('2026-07-01', '2026-07-01', approved),
    ).toBe(false);
    expect(
      policy.deferralIntervalAllowed('2026-07-01', '2028-07-01', approved),
    ).toBe(false); // a two-year default is not assumed
    expect(
      policy.deferralIntervalAllowed('2026-07-01', '2028-07-01', {
        max_interval_days: 800,
      }),
    ).toBe(true); // only the approved policy can allow it
  });

  it('BP-BLUEPRINT-0553-AC-001 Earned award survives unpaid obligations; restrictions need their own policy', () => {
    const clearance = {
      kinds: ['debt', 'library'],
      minimum_impact: 'ceremony-only',
    };
    expect(policy.clearanceMayRestrict(null, 'debt', 'ceremony-only')).toBe(
      false,
    );
    expect(
      policy.clearanceMayRestrict(clearance, 'accommodation', 'ceremony-only'),
    ).toBe(false);
    // Only the approved minimum impact - never withholding a transcript or right.
    expect(
      policy.clearanceMayRestrict(clearance, 'debt', 'withhold-transcript'),
    ).toBe(false);
    expect(
      policy.clearanceMayRestrict(clearance, 'debt', 'ceremony-only'),
    ).toBe(true);
    // Academic truth is computed with no clearance input at all.
    expect(policy.classifyAward.length).toBe(2);
    const earned = policy.classifyAward([result('C1', 1, '70')], AWARD);
    expect(earned).toMatchObject({ ok: true, class_code: 'MERIT' });
    expect(JSON.stringify(earned)).not.toMatch(/debt|clearance|restrict/);
  });

  it('BP-BLUEPRINT-0554-AC-001 Example award bands never override the effective classification authority', () => {
    // Below, on and above the approved boundary (example bands such as 40/50/60/70 are ignored).
    for (const [score, expected] of [
      ['58.4', 'PASS'],
      ['58.5', 'MERIT'],
      ['58.6', 'MERIT'],
      ['50', 'PASS'],
      ['70', 'MERIT'],
      ['41.4', 'NOT_CLASSIFIED'],
    ]) {
      expect(
        policy.classifyAward([result('C1', 1, score)], AWARD),
      ).toMatchObject({ ok: true, class_code: expected });
    }
    // Rounding comes from the policy version.
    expect(
      policy.classifyAward([result('C1', 1, '58.45')], AWARD),
    ).toMatchObject({ class_code: 'MERIT', final_score: '58.5' });
    expect(
      policy.classifyAward([result('C1', 1, '58.45')], {
        ...AWARD,
        rounding_mode: 'floor',
      }),
    ).toMatchObject({ class_code: 'PASS', final_score: '58.4' });
    // The exact repeat treatment applies and every prior attempt is retained as provenance.
    const repeated = [result('C1', 1, '80'), result('C1', 2, '45')];
    const latest = policy.classifyAward(repeated, AWARD);
    expect(latest).toMatchObject({ ok: true, final_score: '45.0' });
    expect(
      policy.classifyAward(repeated, { ...AWARD, repeat_treatment: 'best' }),
    ).toMatchObject({ final_score: '80.0' });
    if (!latest.ok) throw new Error('expected a classification');
    expect(latest.provenance[0]).toMatchObject({
      course_ref: 'C1',
      treatment: 'latest',
      counted: '45',
      attempts: [
        { attempt_no: 1, score: '80' },
        { attempt_no: 2, score: '45' },
      ],
    });
    // Missing or mixed versions are rejected.
    expect(
      policy.classifyAward(
        [
          result('C1', 1, '70'),
          result('C2', 1, '70', { scale_version: 'example' }),
        ],
        AWARD,
      ),
    ).toEqual({ ok: false, code: 'version_mixed' });
    expect(
      policy.classifyAward(
        [result('C1', 1, '70', { rounding_version: '' })],
        AWARD,
      ),
    ).toEqual({ ok: false, code: 'version_mixed' });
    expect(policy.classifyAward([], AWARD)).toEqual({
      ok: false,
      code: 'no_results',
    });
  });

  it('BP-BLUEPRINT-0555-AC-001 Graduation implies no ceremony, attendance, certificate or invitation', () => {
    // The certificate content carries award facts only - no ceremony, attendance or invitation state.
    const content = JSON.parse(policy.certificateContent(certificateFacts()));
    expect(Object.keys(content).sort()).toEqual(
      [
        'award_id',
        'award_ref',
        'award_version_no',
        'awarded_on',
        'certificate_format',
        'class_code',
        'issuer_ref',
        'learner_ref',
        'supersedes_certificate_id',
      ].sort(),
    );
    // Wrong audience or a changed (superseded) ceremony interval version cannot register.
    expect(
      policy.ceremonyRegistrationAllowed(
        ceremony,
        { audience: 'class-2025', requestedAudience: 'class-2026' },
        NOW,
      ),
    ).toEqual({ ok: false, code: 'audience' });
    expect(
      policy.ceremonyRegistrationAllowed(
        { ...ceremony, status: 'superseded' },
        participant,
        NOW,
      ),
    ).toEqual({ ok: false, code: 'superseded' });
    // Verification is against the exact award date, version and issuer mechanism.
    const cert = issued(certificateFacts());
    const award = { version_no: 1, awarded_on: '2026-06-10' };
    const state = {
      revoked: false,
      superseded: false,
      issuer: 'valid' as const,
    };
    expect(policy.certificateVerifies(cert, award, state)).toBe('valid');
    expect(
      policy.certificateVerifies(
        cert,
        { ...award, awarded_on: '2026-06-11' },
        state,
      ),
    ).toBe('invalid');
    expect(
      policy.certificateVerifies(cert, { ...award, version_no: 2 }, state),
    ).toBe('invalid');
    expect(policy.certificateVerifies(cert, null, state)).toBe('invalid');
    // Revoked or substituted issuer evidence never validates a current issue;
    // supersession and issuer revocation stay attributable for history.
    expect(
      policy.certificateVerifies(cert, award, { ...state, issuer: 'revoked' }),
    ).toBe('issuer_revoked');
    expect(
      policy.certificateVerifies(cert, award, { ...state, issuer: 'unknown' }),
    ).toBe('unavailable');
    expect(
      policy.certificateVerifies(
        { ...cert, content_json: cert.content_json.replace('MERIT', 'FIRST') },
        award,
        state,
      ),
    ).toBe('invalid');
    expect(
      policy.certificateVerifies(cert, award, { ...state, superseded: true }),
    ).toBe('superseded');
    expect(
      policy.certificateVerifies(cert, award, { ...state, revoked: true }),
    ).toBe('revoked');
  });

  it('BP-BLUEPRINT-0555-ALUMNI-INVITE-AC-001 Alumni invitation is bounded and withdrawable before dispatch', () => {
    const expires = new Date(NOW.getTime() + 21 * 86_400_000);
    expect(
      policy.invitationDispatchAllowed(
        { state: 'QUEUED', expires_at: expires },
        NOW,
      ),
    ).toEqual({ ok: true });
    // Withdrawn before dispatch: the dispatch is denied, re-decided at dispatch time.
    expect(
      policy.invitationDispatchAllowed(
        { state: 'WITHDRAWN', expires_at: expires },
        NOW,
      ),
    ).toEqual({ ok: false, code: 'withdrawn' });
    // Bounded: the expiry instant itself is already expired.
    expect(
      policy.invitationDispatchAllowed(
        { state: 'QUEUED', expires_at: expires },
        expires,
      ),
    ).toEqual({ ok: false, code: 'expired' });
    // Declined or expired invitations close; nothing reopens them.
    for (const state of ['DECLINED', 'EXPIRED']) {
      expect(
        policy.invitationDispatchAllowed({ state, expires_at: expires }, NOW),
      ).toEqual({ ok: false, code: 'closed' });
    }
    expect(
      policy.invitationDispatchAllowed(
        { state: 'DISPATCHED', expires_at: expires },
        NOW,
      ),
    ).toEqual({ ok: false, code: 'already_dispatched' });
    // The verdict is the whole output: it carries no grant, profile or academic field.
    const verdict = policy.invitationDispatchAllowed(
      { state: 'QUEUED', expires_at: expires },
      NOW,
    );
    expect(Object.keys(verdict)).toEqual(['ok']);
  });

  it('BP-BLUEPRINT-0555-CEREMONY-AC-001 Ceremony registration is idempotent and award alone creates no attendance', () => {
    expect(
      policy.ceremonyRegistrationAllowed(ceremony, participant, NOW),
    ).toEqual({ ok: true });
    // The same facts always give the same verdict (a repeat after a lost response).
    expect(
      policy.ceremonyRegistrationAllowed(ceremony, participant, NOW),
    ).toEqual(policy.ceremonyRegistrationAllowed(ceremony, participant, NOW));
    // Capacity and the half-open interval bound it.
    expect(
      policy.ceremonyRegistrationAllowed(
        { ...ceremony, reserved_count: 2 },
        participant,
        NOW,
      ),
    ).toEqual({ ok: false, code: 'full' });
    expect(
      policy.ceremonyRegistrationAllowed(ceremony, participant, LATER),
    ).toEqual({ ok: false, code: 'closed' });
    // An award with no registration never yields attendance.
    expect(
      policy.attendanceAllowed(
        null,
        'scan-001',
        { interval_start: LATER },
        LATER,
      ),
    ).toEqual({ ok: false, code: 'not_registered' });
    // A cancelled reservation keeps no attendance right.
    expect(
      policy.attendanceAllowed(
        { state: 'CANCELLED' },
        'scan-001',
        { interval_start: LATER },
        LATER,
      ),
    ).toEqual({ ok: false, code: 'not_registered' });
  });

  it('BP-BLUEPRINT-0555-CEREMONY-ATTENDANCE-AC-001 Attendance is marked only from permitted evidence and corrected by append', () => {
    const reserved = { state: 'RESERVED' };
    const started = { interval_start: LATER };
    expect(
      policy.attendanceAllowed(reserved, 'scan-001', started, LATER),
    ).toEqual({ ok: true });
    // Registration alone (no check-in evidence) never marks attendance.
    expect(policy.attendanceAllowed(reserved, '   ', started, LATER)).toEqual({
      ok: false,
      code: 'evidence_required',
    });
    // Not before the ceremony begins.
    expect(
      policy.attendanceAllowed(reserved, 'scan-001', started, NOW),
    ).toEqual({ ok: false, code: 'not_started' });
    // A wrong participant (no registration of this ceremony) is denied.
    expect(policy.attendanceAllowed(null, 'scan-001', started, LATER)).toEqual({
      ok: false,
      code: 'not_registered',
    });
    // The same request gives the same decision.
    expect(
      policy.attendanceAllowed(reserved, 'scan-001', started, LATER),
    ).toEqual(policy.attendanceAllowed(reserved, 'scan-001', started, LATER));
    // Attendance is not an input of the certificate or the award.
    const content = policy.certificateContent(certificateFacts());
    expect(content).not.toMatch(/attend|ceremony|scan/);
  });

  it('BP-BLUEPRINT-0555-CERTIFICATE-AC-001 Certificate issuance replays to the same bytes and a corrected award supersedes by link', () => {
    const facts = certificateFacts();
    // The same award version always yields the same canonical bytes, whatever the key order.
    const reordered = Object.fromEntries(
      Object.entries(facts).reverse(),
    ) as unknown as CertificateContentFacts;
    expect(policy.certificateContent(reordered)).toBe(
      policy.certificateContent(facts),
    );
    const original = issued(facts);
    expect(issued(facts)).toEqual(original);
    // A corrected award source yields a different issue that links the original.
    const corrected = issued(
      certificateFacts({
        award_id: 'award-2',
        award_version_no: 2,
        awarded_on: '2026-06-12',
        supersedes_certificate_id: 'certificate-1',
      }),
    );
    expect(corrected.content_sha256).not.toBe(original.content_sha256);
    expect(JSON.parse(corrected.content_json).supersedes_certificate_id).toBe(
      'certificate-1',
    );
    const v2 = { version_no: 2, awarded_on: '2026-06-12' };
    const state = {
      revoked: false,
      superseded: false,
      issuer: 'valid' as const,
    };
    expect(policy.certificateVerifies(corrected, v2, state)).toBe('valid');
    // The original cannot validate against the corrected award; its history stays attributable.
    expect(policy.certificateVerifies(original, v2, state)).toBe('invalid');
    expect(
      policy.certificateVerifies(
        original,
        { version_no: 1, awarded_on: '2026-06-10' },
        { ...state, superseded: true },
      ),
    ).toBe('superseded');
    // A ceremony registration or a scanned seal is not a certificate input.
    expect(policy.certificateContent(facts)).not.toMatch(/seal|registration/);
  });

  it('BP-BLUEPRINT-0556-AC-001 Reinstatement revalidates the changed catalogue and consequences', () => {
    const open = { status: 'published', published_to: null };
    const prerequisites = { required: ['PRE-ONE'], satisfied: ['PRE-ONE'] };
    expect(policy.reinstatementRefusals(open, prerequisites, NOW)).toEqual([]);
    // The catalogue changed: a withdrawn or closed programme is refused, not toggled back.
    expect(
      policy.reinstatementRefusals(
        { status: 'withdrawn', published_to: null },
        prerequisites,
        NOW,
      ),
    ).toEqual(['programme_withdrawn']);
    expect(policy.reinstatementRefusals(null, prerequisites, NOW)).toEqual([
      'programme_withdrawn',
    ]);
    expect(
      policy.reinstatementRefusals(
        { status: 'published', published_to: NOW },
        prerequisites,
        NOW,
      ),
    ).toEqual(['offering_not_open']);
    // A new prerequisite added since the deferral is revalidated and blocks.
    expect(
      policy.reinstatementRefusals(
        open,
        { required: ['PRE-ONE', 'PRE-TWO'], satisfied: ['PRE-ONE'] },
        NOW,
      ),
    ).toEqual(['prerequisites_unmet']);
    // Every exact reason is named.
    expect(
      policy.reinstatementRefusals(
        { status: 'published', published_to: NOW },
        { required: ['PRE-ONE'], satisfied: [] },
        NOW,
      ),
    ).toEqual(['offering_not_open', 'prerequisites_unmet']);
    // The decision needs the current deferral and programme policies, never a title or status.
    expect(policy.TERTIARY_TRANSITIONS['deferral.reinstate']).toEqual([
      'deferral',
      'programme',
    ]);
    expect(
      policy.policyForTransition(
        'deferral.reinstate',
        profileWith(['deferral', 'programme']),
        { deferral: 'deferral-policy-at-deferral-time' },
      ),
    ).toEqual({ ok: false, reason: 'stale', policy: 'deferral' });
  });
});
