// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
// Feature 90 (features/feature-90-transcript-gpa.md) D2 anchors: one `it` per
// BP-BLUEPRINT-05xx-AC-001 row of the acceptance anchor table; titles are exact.
import { generateKeyPairSync, sign } from 'crypto';
import {
  ACTIVATION_EVIDENCE_FAMILIES,
  APPROVED_ISSUER_ALGORITHM,
  TRANSCRIPT_OPERATIONS,
  decideActivationReadiness,
  decideAppealAdmission,
  decideBand,
  decideDeliveryClaim,
  decideDisclosure,
  decideGpa,
  decideGpaProjectionAddress,
  decideIssuanceSupersession,
  decideOfficialVerification,
  decideProjectionSupersession,
  decideRecognitionPublication,
  decideResultMapping,
  decideScaleActivation,
  decideStanding,
  decideTranscriptAuthority,
  decideTranscriptLabels,
  decideTranscriptMinimization,
  decideTranscriptRecognition,
  type RegisteredIssuerKey,
  type ResultMappingRecord,
  type ScaleVersionRef,
} from './graph-transcript-gpa-policy-helper';
import type { GradingScaleSpec } from '../grades/grading-scale-intervals.helper';
import type { GpaRuleSourceRow } from '../grades/gpa-rule-apply.helper';
import type { EvidenceCase } from '../grades/transcript-activation-evidence.helper';

const band = (
  label: string,
  lower: string,
  upper: string,
  points: string,
  upperInclusive = false,
) => ({
  label,
  lower,
  upper,
  lower_inclusive: true,
  upper_inclusive: upperInclusive,
  points,
});

const SCALE: GradingScaleSpec = {
  input_unit: 'percent',
  resolution_places: 2,
  domain_min: '0',
  domain_max: '100',
  rounding: null,
  bands: [
    band('F', '0', '50', '0'),
    band('D', '50', '60', '1'),
    band('C', '60', '70', '2'),
    band('B', '70', '80', '3'),
    band('A', '80', '100', '4', true),
  ],
};

const LETTERS = [
  { letter: 'A', points: 4 },
  { letter: 'B', points: 3 },
  { letter: 'C', points: 2 },
  { letter: 'F', points: 0 },
];

const COMPLETE_RULE = {
  version_no: 1,
  treatments: {
    publication_states: 'published',
    periods: 'all_terms',
    attempted_vs_earned: 'earned_credits',
    transfer: 'include',
    failed: 'include_zero',
    withdrawn: 'exclude',
    incomplete: 'exclude',
    repeats: 'latest_attempt',
    amnesty: 'none',
    programme_change: 'carry_forward',
    rounding: 'half_up_2dp',
  },
};

const row = (
  id: string,
  grade: string,
  credits: number,
  extra: Partial<GpaRuleSourceRow> = {},
): GpaRuleSourceRow => ({
  id,
  grade,
  credits_earned: credits,
  semester_id: 's1',
  course_id: id,
  status: 'enrolled',
  courses: { credit_hours: credits },
  ...extra,
});

const keyPair = () => {
  const pair = generateKeyPairSync('ed25519');
  return {
    privateKey: pair.privateKey,
    pem: pair.publicKey.export({ type: 'spki', format: 'pem' }).toString(),
  };
};

describe('Graph transcript-gpa policy helper', () => {
  // US-90.1 (BP-BLUEPRINT-0579-001)
  it('BP-BLUEPRINT-0579-AC-001 infers no 4.0 scale fee or official transcript authority for an unconfigured institution', () => {
    const verdict = decideTranscriptAuthority({});
    for (const op of TRANSCRIPT_OPERATIONS) {
      expect(verdict.answers[op].status).toBe('not_configured');
    }
    expect(verdict.answers.gpa).toEqual({
      status: 'not_configured',
      operation: 'gpa',
      missing: ['grading_scale', 'gpa_rule'],
    });
    expect(verdict.answers.fee).toEqual({
      status: 'not_configured',
      operation: 'fee',
      missing: ['fee_schedule'],
    });
    expect(verdict.inferred).toEqual({ scale: null, fee: null });
    expect(verdict.official_transcript_authority).toBe(false);
    // Null is the same as absent: nothing is inferred from a placeholder.
    expect(
      decideTranscriptAuthority({ grading_scale: null, fee_schedule: null })
        .official_transcript_authority,
    ).toBe(false);
    // Only configured inputs make an operation ready.
    const configured = decideTranscriptAuthority({
      grading_scale: { v: 1 },
      gpa_rule: { v: 1 },
      issuer_schema: { v: 1 },
      disclosure_policy: { v: 1 },
    });
    expect(configured.official_transcript_authority).toBe(true);
    expect(configured.answers.fee.status).toBe('not_configured');
    // No scale -> a GPA is refused rather than run on a 4.0 default.
    expect(
      decideGpa({ rule: COMPLETE_RULE, scale: null, rows: [row('a', 'A', 3)] }),
    ).toMatchObject({ ok: false, code: 'GRADING.SCALE.NOT_CONFIGURED' });
  });

  // US-90.2 (BP-BLUEPRINT-0580-001)
  it('BP-BLUEPRINT-0580-AC-001 accepts no gap overlap or implicit pre-rounding change at any grading band endpoint', () => {
    expect(decideScaleActivation(SCALE)).toEqual({ ok: true });
    const cases: Array<[string, string]> = [
      ['49', 'F'],
      ['49.99', 'F'],
      ['50', 'D'],
      ['50.01', 'D'],
      ['59.99', 'D'],
      ['60', 'C'],
      ['79.99', 'B'],
      ['80', 'A'],
      ['100', 'A'],
    ];
    for (const [value, label] of cases) {
      expect(decideBand(SCALE, { value, unit: 'percent' })).toMatchObject({
        ok: true,
        label,
        banded_value: value,
      });
    }
    // Undeclared rounding: 59.5 stays D; declared rounding moves it to C.
    expect(decideBand(SCALE, { value: '59.5', unit: 'percent' })).toMatchObject(
      { label: 'D', banded_value: '59.5' },
    );
    const declared: GradingScaleSpec = {
      ...SCALE,
      rounding: { stage: 'before_banding', places: 0, mode: 'half_up' },
    };
    expect(
      decideBand(declared, { value: '59.5', unit: 'percent' }),
    ).toMatchObject({ label: 'C', banded_value: '60' });
    const gap = {
      ...SCALE,
      bands: [band('F', '0', '50', '0'), band('A', '50.01', '100', '4', true)],
    };
    expect(decideScaleActivation(gap)).toMatchObject({
      ok: false,
      code: 'GRADING.SCALE.GAP',
      detail: '50',
    });
    const overlap = {
      ...SCALE,
      bands: [
        band('F', '0', '50', '0', true),
        band('A', '50', '100', '4', true),
      ],
    };
    expect(decideScaleActivation(overlap)).toMatchObject({
      ok: false,
      code: 'GRADING.SCALE.OVERLAP',
      detail: '50',
    });
    const implicit = {
      ...SCALE,
      rounding: { stage: 'after_banding', places: 0, mode: 'half_up' },
    } as unknown as GradingScaleSpec;
    expect(decideScaleActivation(implicit)).toMatchObject({
      ok: false,
      code: 'GRADING.SCALE.INVALID',
    });
    expect(decideScaleActivation(null)).toMatchObject({
      code: 'GRADING.SCALE.NOT_CONFIGURED',
    });
  });

  // US-90.3 (BP-BLUEPRINT-0581-001)
  it('BP-BLUEPRINT-0581-AC-001 preserves mapping provenance across scale changes and rejects unknown input units', () => {
    const v1: ScaleVersionRef = { id: 'scale-v1', version_no: 1, spec: SCALE };
    const v2: ScaleVersionRef = {
      id: 'scale-v2',
      version_no: 2,
      spec: {
        ...SCALE,
        bands: [
          band('F', '0', '60', '0'),
          band('C', '60', '75', '2'),
          band('A', '75', '100', '4', true),
        ],
      },
    };
    const published = {
      id: 'res-1',
      state: 'published' as const,
      value: '72.5',
      unit: 'percent',
    };
    const first = decideResultMapping({
      result: published,
      scaleInForce: v1,
      history: [],
      actorId: 'registrar-1',
    });
    if (!first.ok) throw new Error(first.code);
    expect(first.record).toMatchObject({
      version_no: 1,
      scale_version_id: 'scale-v1',
      label: 'B',
      points: '3',
      source_value: '72.5',
      supersedes: null,
      mapped_by: 'registrar-1',
    });
    const snapshot = JSON.stringify(first.record);
    const second = decideResultMapping({
      result: published,
      scaleInForce: v2,
      history: first.history,
      actorId: 'registrar-2',
    });
    if (!second.ok) throw new Error(second.code);
    expect(second.outcome).toBe('appended');
    expect(second.record).toMatchObject({
      version_no: 2,
      scale_version_id: 'scale-v2',
      label: 'C',
      supersedes: 1,
      mapped_by: 'registrar-2',
    });
    // The v1 mapping is the same frozen object with the same provenance.
    expect(second.history[0]).toBe(first.record);
    expect(JSON.stringify(second.history[0])).toBe(snapshot);
    expect(Object.isFrozen(first.record)).toBe(true);
    // Unknown unit, draft, stale scale and client values are refused.
    const base = {
      scaleInForce: v2,
      history: second.history as readonly ResultMappingRecord[],
      actorId: 'registrar-1',
    };
    expect(
      decideResultMapping({ ...base, result: { ...published, unit: 'gpa' } }),
    ).toMatchObject({ ok: false, code: 'GRADING.UNIT.UNKNOWN' });
    expect(
      decideResultMapping({
        ...base,
        result: { ...published, state: 'draft' },
      }),
    ).toMatchObject({ ok: false, code: 'RESULT.NOT_PUBLISHED' });
    expect(
      decideResultMapping({
        ...base,
        result: published,
        expectedScaleVersionId: 'scale-v1',
      }),
    ).toMatchObject({ ok: false, code: 'GRADING.SCALE.STALE' });
    expect(
      decideResultMapping({
        ...base,
        result: published,
        clientSuppliedMapping: { label: 'A', points: '4' },
      }),
    ).toMatchObject({ ok: false, code: 'RESULT.MAPPING.CLIENT_VALUE_REFUSED' });
    // Replaying the same source under the same scale appends nothing.
    expect(decideResultMapping({ ...base, result: published })).toMatchObject({
      ok: true,
      outcome: 'unchanged',
      record: second.record,
    });
  });

  // US-90.4 (BP-BLUEPRINT-0582-001)
  it('BP-BLUEPRINT-0582-AC-001 applies only the named versioned GPA inclusion and credit rule and refuses missing policy', () => {
    const rows = [
      row('r1', 'F', 3, {
        course_id: 'MATH',
        enrollment_date: '2025-01-01',
      }),
      row('r2', 'A', 3, {
        course_id: 'MATH',
        enrollment_date: '2025-09-01',
      }),
      row('w1', 'B', 3, { status: 'withdrawn' }),
      row('c1', 'C', 2),
    ];
    const latest = decideGpa({ rule: COMPLETE_RULE, scale: LETTERS, rows });
    expect(latest).toMatchObject({
      ok: true,
      rule_version_no: 1,
      selected_ids: ['c1', 'r2'],
      summary: { totalCredits: 5, cumulativeGpa: 3.2 },
    });
    const allAttempts = decideGpa({
      rule: {
        version_no: 2,
        treatments: {
          ...COMPLETE_RULE.treatments,
          repeats: 'all_attempts',
          withdrawn: 'include',
        },
      },
      scale: LETTERS,
      rows,
    });
    expect(allAttempts).toMatchObject({
      ok: true,
      rule_version_no: 2,
      selected_ids: ['c1', 'r1', 'r2', 'w1'],
      summary: { totalCredits: 11 },
    });
    const { repeats: _omit, ...noRepeats } = COMPLETE_RULE.treatments;
    expect(
      decideGpa({
        rule: { version_no: 3, treatments: noRepeats },
        scale: LETTERS,
        rows,
      }),
    ).toMatchObject({
      ok: false,
      code: 'GPA.RULE.INCOMPLETE',
      missing: ['repeats'],
    });
    expect(decideGpa({ rule: null, scale: LETTERS, rows })).toMatchObject({
      ok: false,
      code: 'GPA.RULE.MISSING',
    });
    expect(
      decideGpa({
        rule: COMPLETE_RULE,
        scale: LETTERS,
        rows: [row('x', 'Z', 3)],
      }),
    ).toMatchObject({ ok: false, code: 'GPA.SOURCE.UNMAPPED', detail: 'Z' });
  });

  // US-90.5 (BP-BLUEPRINT-0583-001)
  it('BP-BLUEPRINT-0583-AC-001 reproduces the same content-addressed projection and supersedes atomically on correction', () => {
    const rows = [row('b', 'B', 3), row('a', 'A', 3)];
    const input = {
      ruleVersionNo: 1,
      rule: COMPLETE_RULE.treatments,
      scale: LETTERS,
    };
    const one = decideGpaProjectionAddress({ ...input, rows });
    const two = decideGpaProjectionAddress({
      ...input,
      rows: [...rows].reverse(),
    });
    if (!('content_address' in one) || !('content_address' in two)) {
      throw new Error('unexpected refusal');
    }
    expect(one.content_address).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(two.content_address).toBe(one.content_address);
    const corrected = decideGpaProjectionAddress({
      ...input,
      rows: [row('b', 'C', 3), row('a', 'A', 3)],
    });
    if (!('content_address' in corrected)) throw new Error('refused');
    expect(corrected.content_address).not.toBe(one.content_address);

    const current = {
      id: 'p1',
      version_no: 1,
      content_address: one.content_address,
    };
    expect(
      decideProjectionSupersession({
        current,
        basedOnId: 'p1',
        candidateAddress: one.content_address,
      }),
    ).toEqual({ ok: true, outcome: 'reuse', projection: current });
    expect(
      decideProjectionSupersession({
        current,
        basedOnId: 'p1',
        candidateAddress: corrected.content_address,
      }),
    ).toEqual({
      ok: true,
      outcome: 'supersede',
      retained: current,
      next_version_no: 2,
      supersedes: 'p1',
      content_address: corrected.content_address,
    });
    // A concurrent correction already moved the projection: explicit conflict.
    expect(
      decideProjectionSupersession({
        current: { id: 'p2', version_no: 2, content_address: 'sha256:other' },
        basedOnId: 'p1',
        candidateAddress: corrected.content_address,
      }),
    ).toMatchObject({ ok: false, code: 'GPA.PROJECTION.CONFLICT' });
  });

  // US-90.6 (BP-BLUEPRINT-0584-001)
  it('BP-BLUEPRINT-0584-AC-001 minimizes the transcript to the approved issuer schema fields', () => {
    const source = Object.freeze({
      learner_name: 'Ama Mensah',
      student_number: 'S-001',
      courses: [{ code: 'MATH' }],
      national_id: 'GHA-123',
      disability_status: 'recorded',
      guardian_phone: '+233000000',
    });
    const before = JSON.stringify(source);
    const verdict = decideTranscriptMinimization({
      source,
      approvedSchema: {
        issuer_id: 'issuer-1',
        schema_version: 1,
        allowed_fields: ['learner_name', 'student_number', 'courses'],
      },
      requestedFields: [
        'learner_name',
        'student_number',
        'courses',
        'national_id',
        'disability_status',
        'guardian_phone',
      ],
    });
    expect(verdict).toEqual({
      ok: true,
      document: {
        learner_name: 'Ama Mensah',
        student_number: 'S-001',
        courses: [{ code: 'MATH' }],
      },
      omitted_fields: ['disability_status', 'guardian_phone', 'national_id'],
    });
    // The source record (the database copy) still holds the extra fields.
    expect(JSON.stringify(source)).toBe(before);
    expect(source.national_id).toBe('GHA-123');
    expect(
      decideTranscriptMinimization({
        source,
        approvedSchema: null,
        requestedFields: ['learner_name'],
      }),
    ).toMatchObject({ ok: false, code: 'TRANSCRIPT.ISSUER.NOT_CONFIGURED' });
    expect(
      decideTranscriptMinimization({
        source,
        approvedSchema: {
          issuer_id: 'issuer-1',
          schema_version: 2,
          allowed_fields: ['learner_name', 'national_id'],
        },
        requestedFields: ['national_id'],
      }),
    ).toMatchObject({ ok: false, code: 'TRANSCRIPT.SCHEMA.INVALID' });
  });

  // US-90.7 (BP-BLUEPRINT-0585-001)
  it('BP-BLUEPRINT-0585-AC-001 rejects a scanned seal on client bytes and substituted issuer or key evidence', () => {
    const v1 = keyPair();
    const other = keyPair();
    const keys: RegisteredIssuerKey[] = [
      {
        issuer_id: 'issuer-1',
        key_version: 1,
        algorithm: APPROVED_ISSUER_ALGORITHM,
        public_key_pem: v1.pem,
      },
      {
        issuer_id: 'issuer-2',
        key_version: 1,
        algorithm: APPROVED_ISSUER_ALGORITHM,
        public_key_pem: other.pem,
      },
    ];
    const bytes = Buffer.from('{"transcript":"issued"}');
    const signature = sign(null, bytes, v1.privateKey);
    const valid = {
      bytes,
      signature,
      issuer_id: 'issuer-1',
      algorithm: APPROVED_ISSUER_ALGORITHM,
      key_version: 1,
    };
    expect(decideOfficialVerification(valid, keys, [])).toMatchObject({
      ok: true,
      verified: true,
      key_state: 'active',
    });
    const scanned = decideOfficialVerification(
      {
        ...valid,
        bytes: Buffer.from('client generated pdf'),
        signature: null,
        scanned_seal_image: Buffer.from('PNG seal'),
      },
      keys,
      [],
    );
    expect(scanned).toMatchObject({
      ok: false,
      code: 'TRANSCRIPT.SIGNATURE.INVALID',
    });
    const evidenceBefore = signature.toString('hex');
    for (const substituted of [
      { ...valid, issuer_id: 'issuer-2' },
      { ...valid, algorithm: 'rsa-pss' },
      { ...valid, key_version: 2 },
      { ...valid, bytes: Buffer.from('{"transcript":"altered"}') },
    ]) {
      expect(decideOfficialVerification(substituted, keys, [])).toMatchObject({
        ok: false,
        code: 'TRANSCRIPT.SIGNATURE.INVALID',
      });
    }
    // Retained evidence is unchanged.
    expect(signature.toString('hex')).toBe(evidenceBefore);
    expect(
      decideOfficialVerification(valid, keys, [
        { key_version: 1, event_kind: 'revoked', superseded_by_version: null },
      ]),
    ).toMatchObject({ ok: false, code: 'TRANSCRIPT.KEY.REVOKED' });
  });

  // US-90.8 (BP-BLUEPRINT-0586-001)
  it('BP-BLUEPRINT-0586-AC-001 labels completeness and authenticity independently with pending appealed and omitted results', () => {
    const results = [
      { course_code: 'MATH', state: 'released' as const },
      { course_code: 'PHYS', state: 'pending' as const },
      { course_code: 'CHEM', state: 'appealed' as const },
      { course_code: 'ART', state: 'omitted' as const },
    ];
    const issuance = { issuance_id: 'iss-1', key_id: 'k1' };
    const interimUnofficial = decideTranscriptLabels({
      scope: 'interim',
      authenticity: 'unofficial',
      as_of: '2026-11-01T00:00:00.000Z',
      completeness_rule_satisfied: false,
      results,
    });
    expect(interimUnofficial).toMatchObject({
      ok: true,
      scope: 'interim',
      authenticity: 'unofficial',
      pending_results: ['PHYS'],
      appealed_results: ['CHEM'],
      omitted_results: ['ART'],
      issuance_reference: null,
    });
    expect(
      decideTranscriptLabels({
        scope: 'interim',
        authenticity: 'official',
        as_of: '2026-11-01T00:00:00.000Z',
        completeness_rule_satisfied: false,
        results,
        issuance,
      }),
    ).toMatchObject({ ok: true, scope: 'interim', authenticity: 'official' });
    expect(
      decideTranscriptLabels({
        scope: 'final',
        authenticity: 'unofficial',
        as_of: null,
        completeness_rule_satisfied: true,
        results: [],
      }),
    ).toMatchObject({ ok: true, scope: 'final', authenticity: 'unofficial' });
    // Completeness never supplies authenticity; a seal never implies finality.
    expect(
      decideTranscriptLabels({
        scope: 'final',
        authenticity: 'official',
        as_of: null,
        completeness_rule_satisfied: true,
        results: [],
      }),
    ).toMatchObject({
      ok: false,
      code: 'TRANSCRIPT.AUTHENTICITY.ISSUANCE_REQUIRED',
    });
    expect(
      decideTranscriptLabels({
        scope: 'final',
        authenticity: 'official',
        as_of: null,
        completeness_rule_satisfied: false,
        results,
        issuance,
      }),
    ).toMatchObject({
      ok: false,
      code: 'TRANSCRIPT.SCOPE.FINAL_NOT_PERMITTED',
    });
    expect(
      decideTranscriptLabels({
        scope: 'interim',
        authenticity: 'unofficial',
        as_of: '2026-11-01T00:00:00.000Z',
        completeness_rule_satisfied: false,
        results,
        issuance,
      }),
    ).toMatchObject({
      ok: false,
      code: 'TRANSCRIPT.AUTHENTICITY.SEAL_ON_UNOFFICIAL',
    });
    expect(
      decideTranscriptLabels({
        scope: 'interim',
        authenticity: 'unofficial',
        as_of: null,
        completeness_rule_satisfied: false,
        results,
      }),
    ).toMatchObject({ ok: false, code: 'TRANSCRIPT.SCOPE.AS_OF_REQUIRED' });
  });

  // US-90.9 (BP-BLUEPRINT-0587-001)
  it('BP-BLUEPRINT-0587-AC-001 reauthorizes purpose and recipient and claims delivery only', () => {
    const t = (d: number) => new Date(Date.UTC(2026, 10, d));
    const grants = [
      {
        purpose_code: 'scholarship',
        recipient_id: 'uni-a',
        status: 'granted' as const,
        recorded_at: t(1),
      },
    ];
    const selectedA = [
      { purpose_code: 'scholarship', recipient_id: 'uni-a', selected_at: t(2) },
    ];
    expect(
      decideDisclosure({
        purpose_code: 'scholarship',
        recipient_id: 'uni-a',
        selections: selectedA,
        grants,
      }),
    ).toEqual({ ok: true, authorizes: 'delivery_only' });
    // Substituting the recipient without re-selection is refused.
    expect(
      decideDisclosure({
        purpose_code: 'scholarship',
        recipient_id: 'uni-b',
        selections: selectedA,
        grants,
      }),
    ).toMatchObject({ ok: false, code: 'DISCLOSURE.RESELECTION_REQUIRED' });
    // Re-selected, but the purpose alone grants nothing for the new recipient.
    const selectedB = [
      ...selectedA,
      { purpose_code: 'scholarship', recipient_id: 'uni-b', selected_at: t(3) },
    ];
    expect(
      decideDisclosure({
        purpose_code: 'scholarship',
        recipient_id: 'uni-b',
        selections: selectedB,
        grants,
      }),
    ).toMatchObject({ ok: false, code: 'DISCLOSURE.NOT_AUTHORIZED' });
    // A later withdrawal ends the grant.
    expect(
      decideDisclosure({
        purpose_code: 'scholarship',
        recipient_id: 'uni-a',
        selections: selectedA,
        grants: [
          ...grants,
          { ...grants[0], status: 'withdrawn' as const, recorded_at: t(4) },
        ],
      }),
    ).toMatchObject({ ok: false, code: 'DISCLOSURE.NOT_AUTHORIZED' });
    const record = decideDeliveryClaim({
      request_id: 'req-1',
      purpose_code: 'scholarship',
      recipient_id: 'uni-a',
      delivered_at: t(5).toISOString(),
    });
    expect(record.claim).toBe('delivery_only');
    expect(record.outcome).toEqual({ status: 'not_evidenced' });
    expect(JSON.stringify(record)).not.toMatch(/accepted|recogni[sz]ed|relied/);
  });

  // US-90.10 (BP-BLUEPRINT-0588-001)
  it('BP-BLUEPRINT-0588-AC-001 keeps old issued bytes verifiable after key rotation and source correction', () => {
    const v1 = keyPair();
    const v2 = keyPair();
    const keys: RegisteredIssuerKey[] = [
      {
        issuer_id: 'issuer-1',
        key_version: 1,
        algorithm: 'ed25519',
        public_key_pem: v1.pem,
      },
      {
        issuer_id: 'issuer-1',
        key_version: 2,
        algorithm: 'ed25519',
        public_key_pem: v2.pem,
      },
    ];
    const rotated = [
      { key_version: 1, event_kind: 'superseded', superseded_by_version: 2 },
    ];
    const oldBytes = Buffer.from('{"gpa":"3.10"}');
    const oldSig = sign(null, oldBytes, v1.privateKey);
    expect(
      decideOfficialVerification(
        {
          bytes: oldBytes,
          signature: oldSig,
          issuer_id: 'issuer-1',
          algorithm: 'ed25519',
          key_version: 1,
        },
        keys,
        rotated,
      ),
    ).toMatchObject({ ok: true, key_version: 1, key_state: 'superseded' });
    // The historical bytes do not verify under the new key version.
    expect(
      decideOfficialVerification(
        {
          bytes: oldBytes,
          signature: oldSig,
          issuer_id: 'issuer-1',
          algorithm: 'ed25519',
          key_version: 2,
        },
        keys,
        rotated,
      ),
    ).toMatchObject({ ok: false, code: 'TRANSCRIPT.SIGNATURE.INVALID' });
    const lineage = [
      { id: 'iss-1', supersedes: null },
      { id: 'iss-2', supersedes: 'iss-1' },
    ];
    expect(decideIssuanceSupersession('iss-1', lineage)).toEqual({
      status: 'superseded',
      superseded_by: 'iss-2',
    });
    expect(decideIssuanceSupersession('iss-2', lineage)).toEqual({
      status: 'current',
    });
  });

  // US-90.11 (BP-BLUEPRINT-0589-001)
  it('BP-BLUEPRINT-0589-AC-001 publishes no recognition without a versioned award and lawful disclosure decision', () => {
    expect(
      decideRecognitionPublication({
        gpa: 3.5,
        award: null,
        disclosurePolicy: null,
      }),
    ).toEqual({
      published: [],
      public_name_published: false,
      reason: 'no_award_decision',
    });
    expect(
      decideRecognitionPublication({
        gpa: 3.9,
        award: {
          award_code: 'deans_list',
          status: 'pending',
          consent: 'granted',
        },
        disclosurePolicy: {
          issuer_id: 'i',
          schema_version: 1,
          disclosed_recognition_fields: ['deans_list'],
        },
      }),
    ).toMatchObject({ published: [], reason: 'no_approved_award' });
    expect(
      decideRecognitionPublication({
        gpa: 3.9,
        award: {
          award_code: 'deans_list',
          status: 'approved',
          consent: 'withdrawn',
        },
        disclosurePolicy: {
          issuer_id: 'i',
          schema_version: 1,
          disclosed_recognition_fields: ['deans_list'],
        },
      }),
    ).toMatchObject({ published: [], reason: 'consent_not_granted' });
    expect(
      decideRecognitionPublication({
        gpa: null,
        award: {
          award_code: 'deans_list',
          status: 'approved',
          consent: 'granted',
        },
        disclosurePolicy: {
          issuer_id: 'i',
          schema_version: 1,
          disclosed_recognition_fields: ['deans_list'],
        },
      }),
    ).toEqual({
      published: ['deans_list'],
      public_name_published: false,
      reason: 'approved_award_and_disclosure',
    });
  });

  // US-90.12 (BP-BLUEPRINT-0590-001)
  it('BP-BLUEPRINT-0590-AC-001 keeps standing a reasoned appealable decision not imposed by a cached GPA', () => {
    expect(
      decideStanding({
        cachedGpa: 1.2,
        automatedDemand: 'probation',
        decision: null,
      }),
    ).toMatchObject({ ok: false, code: 'STANDING.DECISION.REQUIRED' });
    expect(
      decideStanding({ cachedGpa: 0.4, automatedDemand: null, decision: null }),
    ).toEqual({ ok: true, standing: 'no_decision', appealable: false });
    const decision = {
      standing_code: 'probation',
      decided_by: 'board-1',
      actor_authorized: true,
      reason: 'two failed terms after support plan',
      policy_ref: 'programme-policy-v3',
      evidence_ref: 'evidence-9',
      notice_ref: 'notice-4',
      appeal_deadline: new Date('2026-12-01T00:00:00.000Z'),
    };
    // The cached GPA is ignored: a high GPA cannot undo, a low one cannot impose.
    expect(
      decideStanding({ cachedGpa: 3.9, automatedDemand: null, decision }),
    ).toEqual({ ok: true, standing: 'probation', appealable: true });
    expect(
      decideStanding({
        cachedGpa: null,
        automatedDemand: null,
        decision: { ...decision, reason: ' ' },
      }),
    ).toMatchObject({ ok: false, code: 'STANDING.DECISION.INCOMPLETE' });
    expect(
      decideStanding({
        cachedGpa: null,
        automatedDemand: null,
        decision: { ...decision, actor_authorized: false },
      }),
    ).toMatchObject({ ok: false, code: 'STANDING.ACTOR.UNAUTHORIZED' });
    expect(
      decideStanding({
        cachedGpa: null,
        automatedDemand: null,
        decision: { ...decision, standing_code: 'reduced_load_50pct' },
      }),
    ).toMatchObject({ ok: false, code: 'STANDING.CODE.UNKNOWN' });
  });

  // US-90.13 (BP-BLUEPRINT-0591-001)
  it('BP-BLUEPRINT-0591-AC-001 omits recognition fields from the transcript unless award and issuer disclosure both permit', () => {
    const document = {
      learner_name: 'Ama',
      honours: 'First Class',
      deans_list: true,
    };
    const awards = [
      {
        award_code: 'honours',
        status: 'approved' as const,
        consent: 'granted' as const,
      },
      {
        award_code: 'deans_list',
        status: 'approved' as const,
        consent: 'granted' as const,
      },
    ];
    const verdict = decideTranscriptRecognition({
      document,
      awards,
      policy: {
        issuer_id: 'i',
        schema_version: 1,
        disclosed_recognition_fields: ['honours'],
      },
    });
    expect(verdict.document).toEqual({
      learner_name: 'Ama',
      honours: 'First Class',
    });
    expect(verdict.decision.withheld).toEqual([
      { award_code: 'deans_list', reason: 'disclosure_not_authorized' },
    ]);
    // The private projection (input) is untouched.
    expect(document.deans_list).toBe(true);
    // Completion implies no consent: not_recorded withholds.
    expect(
      decideTranscriptRecognition({
        document,
        awards: [
          {
            award_code: 'honours',
            status: 'approved',
            consent: 'not_recorded',
          },
        ],
        policy: {
          issuer_id: 'i',
          schema_version: 1,
          disclosed_recognition_fields: ['honours'],
        },
      }).document,
    ).not.toHaveProperty('honours');
    expect(
      decideTranscriptRecognition({ document, awards, policy: null }).decision
        .published,
    ).toEqual([]);
  });

  // US-90.14 (BP-BLUEPRINT-0594-001)
  it('BP-BLUEPRINT-0594-AC-001 passes boundary signing snapshot and appeal recovery cases independently before activation', () => {
    const passed = (code: string): EvidenceCase => ({
      code,
      status: 'passed',
      detail: '',
    });
    const all = ACTIVATION_EVIDENCE_FAMILIES.map(passed);
    expect(decideActivationReadiness(all)).toEqual({
      status: 'ready',
      blocking: [],
    });
    // Each family stands alone: drop, fail or not-evidence any one and it blocks.
    for (const family of ACTIVATION_EVIDENCE_FAMILIES) {
      const without = all.filter((c) => c.code !== family);
      expect(decideActivationReadiness(without)).toEqual({
        status: 'blocked',
        blocking: [family],
      });
      const failed = all.map((c) =>
        c.code === family ? { ...c, status: 'failed' as const } : c,
      );
      expect(decideActivationReadiness(failed).blocking).toEqual([family]);
      const pending = all.map((c) =>
        c.code === family ? { ...c, status: 'not_evidenced' as const } : c,
      );
      expect(decideActivationReadiness(pending).blocking).toEqual([family]);
    }
    // A duplicate case cannot hide a failure behind a pass.
    expect(
      decideActivationReadiness([
        ...all,
        { code: all[0].code, status: 'failed', detail: '' },
      ]).blocking,
    ).toEqual([all[0].code]);
    // Appeal: identity, conflict and deadline exception.
    const filing = {
      now: new Date('2026-12-02T00:00:00.000Z'),
      appealDeadline: new Date('2026-12-01T00:00:00.000Z'),
      exceptionReason: null as string | null,
      filerId: 'learner-1',
      deciderId: 'board-1',
    };
    const base = {
      decisionStudentId: 'stu-1',
      filerPermittedStudentIds: ['stu-1'],
      reviewerId: 'rev-1',
    };
    expect(
      decideAppealAdmission({
        ...base,
        filing,
        filerPermittedStudentIds: ['stu-2'],
      }),
    ).toMatchObject({
      ok: false,
      code: 'APPEAL.IDENTITY.MISMATCH',
    });
    expect(
      decideAppealAdmission({ ...base, filing, reviewerId: 'board-1' }),
    ).toMatchObject({
      ok: false,
      code: 'APPEAL.REVIEWER.CONFLICT',
    });
    expect(decideAppealAdmission({ ...base, filing })).toEqual({
      admitted: false,
      code: 'STANDING.APPEAL.DEADLINE_PASSED',
    });
    expect(
      decideAppealAdmission({
        ...base,
        filing: { ...filing, exceptionReason: 'hospitalised' },
      }),
    ).toEqual({ admitted: true, filedAfterDeadline: true });
    // Boundary / credit cases each pass on their own.
    expect(decideBand(SCALE, { value: '50', unit: 'percent' })).toMatchObject({
      label: 'D',
    });
    expect(
      decideBand(SCALE, { value: '49.99', unit: 'percent' }),
    ).toMatchObject({ label: 'F' });
    expect(
      decideGpa({
        rule: COMPLETE_RULE,
        scale: LETTERS,
        rows: [row('a', 'A', 3), row('z', 'F', 0)],
      }),
    ).toMatchObject({
      ok: true,
      summary: { totalCredits: 3, cumulativeGpa: 4 },
    });
  });
});
