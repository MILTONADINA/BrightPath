// Clause: INV-VERIFY-012 / INV-VERIFY-024 - every case invokes the helper and
// asserts a verdict that can fail; no source-text match is the sole proof.
// Spec: features/feature-97-canonical-controls.md (D2 helper spec).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts = require('typescript');
import {
  APPROVAL_IS_A_GOVERNED_REGISTER_ACT,
  CANONICAL_CONTROLS_POLICY_VERSION,
  COMPETENT_OWNER_ROLES,
  DISPOSITIONS,
  FALSIFICATION_TRIGGERS,
  FORBIDDEN_SELECTOR_KEYS,
  MAX_RECEIPTS,
  PROTOCOL_FIELDS,
  SEVERE_BREACHES,
  STOP_CONDITIONS,
  ZERO_TOLERANCE_STATES,
  evaluateCanonicalControlsPolicy,
  type CanonicalControlsEvaluation,
  type CanonicalControlsResult,
  type ProtocolFieldId,
} from './graph-canonical-controls-policy-helper';

// Synthetic, content-free digests and opaque references only (FR-015).
const digest = (seed: string) => seed.repeat(64).slice(0, 64);
const PROTOCOL = { id: 'protocol:bp-pilot-outcome/v1', sha256: digest('a') };
const RULE_SHA = digest('b');
const IMPLEMENTER = 'actor:implementer-1';

type Mutable<T> = { -readonly [K in keyof T]: T[K] };
type Input = Mutable<Record<string, unknown>>;

const definedField = (fieldId: ProtocolFieldId) => ({
  fieldId,
  state: 'DEFINED',
  evidence: {
    id: `evidence:${fieldId}`,
    sha256: fieldId === 'decision_rule' ? RULE_SHA : digest('c'),
  },
});

const receipts = () => [
  {
    receiptId: 'receipt:po',
    role: 'PRODUCT_OWNER',
    approverRef: 'actor:product-owner',
    protocolSha256: PROTOCOL.sha256,
    coversAdverseStopRules: true,
  },
  {
    receiptId: 'receipt:ir',
    role: 'INDEPENDENT_REVIEWER',
    approverRef: 'actor:reviewer',
    protocolSha256: PROTOCOL.sha256,
    sourceDataSha256: digest('d'),
    recomputationMatched: true,
  },
  ...COMPETENT_OWNER_ROLES.map((role) => ({
    receiptId: `receipt:${role.toLowerCase()}`,
    role,
    approverRef: `actor:${role.toLowerCase()}`,
    protocolSha256: PROTOCOL.sha256,
    fieldIds: ['rights_safety_guardrail'],
  })),
];

const passingStudy = () => ({
  decisionRuleSha256: RULE_SHA,
  triggers: Object.fromEntries(FALSIFICATION_TRIGGERS.map((t) => [t, 'NO'])),
  stopConditions: Object.fromEntries(STOP_CONDITIONS.map((s) => [s, 'NO'])),
});

/** Everything the spec asks for, so each case removes exactly one thing. */
const complete = (): Input => ({
  policyVersion: CANONICAL_CONTROLS_POLICY_VERSION,
  reviewedProtocol: { ...PROTOCOL },
  implementerRef: IMPLEMENTER,
  fields: PROTOCOL_FIELDS.map(definedField),
  discoveryEvidence: [
    {
      kind: 'JOURNEY_IS_REAL',
      evidence: { id: 'discovery:journey', sha256: digest('e') },
    },
    {
      kind: 'BURDEN_IS_REAL',
      evidence: { id: 'discovery:burden', sha256: digest('f') },
    },
  ],
  receipts: receipts(),
});

const evaluated = (input: unknown): CanonicalControlsEvaluation => {
  const result = evaluateCanonicalControlsPolicy(input);
  if (result.kind !== 'EVALUATED') {
    throw new Error(
      `expected an evaluation, got ${result.code} at ${result.path}`,
    );
  }
  return result;
};

const expectNothingGranted = (result: CanonicalControlsResult) => {
  expect(result.claimsPermitted).toBe(false);
  expect(result.implementationJustified).toBe(false);
  expect(result.activationAuthorized).toBe(false);
};

describe('canonical controls policy helper (BP-PILOT-OUTCOME-001)', () => {
  it('keeps the pilot outcome hypothesis unapproved and claim-free while any measurement field is TBD', () => {
    // SC-001: every one of the nine fields, one at a time.
    expect(Array.from(PROTOCOL_FIELDS).length).toBeGreaterThan(0);
    for (const fieldId of PROTOCOL_FIELDS) {
      const input = complete();
      input.fields = PROTOCOL_FIELDS.map((id) =>
        id === fieldId ? { fieldId: id, state: 'TBD' } : definedField(id),
      );
      const result = evaluated(input);
      expect(result.disposition).toBe('ROADMAP_CANDIDATE');
      expect(result.blockers).toContain(`FIELD_TBD:${fieldId}`);
      expect(result.blockers.filter((b) => b.startsWith('FIELD_TBD:'))).toEqual(
        [`FIELD_TBD:${fieldId}`],
      );
      expect(result.fieldStatus[fieldId]).toBe('TBD');
      expectNothingGranted(result);
    }
  });

  it('stays awaiting approval when every field is defined but an owner or reviewer receipt is absent', () => {
    const input = complete();
    input.receipts = receipts().filter(
      (r) => r.role !== 'INDEPENDENT_REVIEWER',
    );
    const result = evaluated(input);
    expect(result.disposition).toBe('EVIDENCE_COMPLETE_AWAITING_APPROVAL');
    expect(result.blockers).toContain(
      'RECEIPT_MISSING:INDEPENDENT_RECOMPUTATION',
    );
    expectNothingGranted(result);

    const noOwner = complete();
    noOwner.receipts = receipts().filter((r) => r.role !== 'PRODUCT_OWNER');
    expect(evaluated(noOwner).blockers).toContain(
      'RECEIPT_MISSING:PRODUCT_OWNER_PROTOCOL_AND_ADVERSE_STOP',
    );
  });

  it('refuses a field value that carries no verified evidence reference or owner receipt', () => {
    const input = complete();
    input.fields = PROTOCOL_FIELDS.map((id) =>
      id === 'primary_outcome'
        ? { fieldId: id, state: 'DEFINED', value: '95 percent by 09:00' }
        : definedField(id),
    );
    const result = evaluated(input);
    expect(result.fieldStatus.primary_outcome).toBe('TBD');
    expect(result.blockers).toContain('FIELD_TBD:primary_outcome');
    expect(result.disposition).toBe('ROADMAP_CANDIDATE');
    expect(JSON.stringify(result)).not.toContain('95 percent');
    expectNothingGranted(result);
  });

  it('names every missing prerequisite exactly and invents no value for a TBD field', () => {
    const input = complete();
    input.fields = [];
    input.discoveryEvidence = [];
    input.receipts = [];
    const result = evaluated(input);
    expect(result.disposition).toBe('ROADMAP_CANDIDATE');
    expect(result.blockers).toEqual([
      ...PROTOCOL_FIELDS.map((id) => `FIELD_TBD:${id}`),
      'DISCOVERY_EVIDENCE_MISSING:JOURNEY_IS_REAL',
      'DISCOVERY_EVIDENCE_MISSING:BURDEN_IS_REAL',
      'RECEIPT_MISSING:PRODUCT_OWNER_PROTOCOL_AND_ADVERSE_STOP',
      'RECEIPT_MISSING:INDEPENDENT_RECOMPUTATION',
      ...COMPETENT_OWNER_ROLES.map((role) => `RECEIPT_MISSING:${role}`),
      APPROVAL_IS_A_GOVERNED_REGISTER_ACT,
    ]);
    expect(Object.values(result.fieldStatus)).toEqual(
      PROTOCOL_FIELDS.map(() => 'TBD'),
    );
    expect(JSON.stringify(result)).not.toMatch(
      /efficacy|time-saving|adopt|saves/i,
    );
    expectNothingGranted(result);
  });

  it('returns the hypothesis to discovery on each predefined falsification trigger', () => {
    for (const trigger of FALSIFICATION_TRIGGERS) {
      const input = complete();
      const study = passingStudy();
      study.triggers[trigger] = 'YES';
      input.study = study;
      const result = evaluated(input);
      expect(result.disposition).toBe('FALSIFIED_RETURNED_TO_DISCOVERY');
      expect(result.falsifiedBy).toEqual([trigger]);
      expect(result.blockers).toContain(`FALSIFIED:${trigger}`);
      expectNothingGranted(result);
    }
    // Two triggers at once: one deterministic disposition listing both.
    const both = complete();
    const study = passingStudy();
    study.triggers[FALSIFICATION_TRIGGERS[3]] = 'YES';
    study.triggers[FALSIFICATION_TRIGGERS[0]] = 'YES';
    both.study = study;
    expect(evaluated(both).falsifiedBy).toEqual([
      FALSIFICATION_TRIGGERS[0],
      FALSIFICATION_TRIGGERS[3],
    ]);
  });

  it('treats a confirmed severe rights or safety breach as a stop, not an average', () => {
    expect(SEVERE_BREACHES).toHaveLength(5);
    for (const breach of SEVERE_BREACHES) {
      const input = complete();
      const study = passingStudy();
      study.stopConditions[breach] = 'YES';
      input.study = study;
      const result = evaluated(input);
      expect(result.disposition).toBe('STOPPED');
      expect(result.stoppedBy).toEqual([breach]);
      expectNothingGranted(result);
    }
    // A breach also beats a falsification trigger: the stop wins.
    const input = complete();
    const study = passingStudy();
    study.stopConditions.CROSS_TENANT_SCHOOL_OR_LEARNER_DISCLOSURE = 'YES';
    study.triggers.PRIMARY_RULE_FAILED = 'YES';
    input.study = study;
    expect(evaluated(input).disposition).toBe('STOPPED');
  });

  it('treats fabricated or silently lost acknowledged state as zero tolerance', () => {
    expect(Array.from(ZERO_TOLERANCE_STATES).length).toBeGreaterThan(0);
    for (const state of ZERO_TOLERANCE_STATES) {
      const input = complete();
      const study = passingStudy();
      study.stopConditions[state] = 'YES';
      input.study = study;
      const result = evaluated(input);
      expect(result.disposition).toBe('STOPPED');
      expect(result.stoppedBy).toEqual([state]);
    }
  });

  it('treats a changed decision rule as a new protocol version that restarts approval', () => {
    const input = complete();
    input.study = { ...passingStudy(), decisionRuleSha256: digest('9') };
    const result = evaluated(input);
    expect(result.blockers).toContain('POST_HOC_DECISION_RULE');
    expect(result.disposition).toBe('ROADMAP_CANDIDATE');
    expectNothingGranted(result);

    // The changed rule is new protocol bytes: every earlier receipt is stale.
    const rebound = complete();
    rebound.reviewedProtocol = { id: PROTOCOL.id, sha256: digest('8') };
    const restarted = evaluated(rebound);
    expect(restarted.blockers).toContain(
      'RECEIPT_MISSING:PRODUCT_OWNER_PROTOCOL_AND_ADVERSE_STOP',
    );
    expect(restarted.blockers).toContain('RECEIPT_STALE:receipt:po');

    // The earlier verdict is not rewritten: re-evaluating the original input
    // after the changed one gives the identical earlier result.
    const earlier = evaluated(complete());
    evaluated(input);
    expect(evaluated(complete())).toEqual(earlier);
  });

  it('treats a baseline as defined only with an independent recomputation receipt', () => {
    const input = complete();
    input.receipts = receipts().map((r) =>
      r.role === 'INDEPENDENT_REVIEWER'
        ? { ...r, recomputationMatched: false }
        : r,
    );
    expect(evaluated(input).blockers).toContain(
      'RECEIPT_MISSING:INDEPENDENT_RECOMPUTATION',
    );

    const selfCertified = complete();
    selfCertified.receipts = receipts().map((r) =>
      r.role === 'INDEPENDENT_REVIEWER'
        ? { ...r, approverRef: IMPLEMENTER }
        : r,
    );
    const result = evaluated(selfCertified);
    expect(result.blockers).toContain('INDEPENDENT_REVIEW_SELF_CERTIFIED');
    expect(result.blockers).toContain(
      'RECEIPT_MISSING:INDEPENDENT_RECOMPUTATION',
    );

    const withReceipt = evaluated(complete());
    expect(withReceipt.blockers).not.toContain(
      'RECEIPT_MISSING:INDEPENDENT_RECOMPUTATION',
    );
    expect(withReceipt.fieldStatus.cohort_and_baseline).toBe('DEFINED');
  });

  it('names the missing competent-owner approval and lets no other owner stand in', () => {
    const input = complete();
    input.receipts = [
      ...receipts().filter((r) => r.role !== 'PRIVACY_OWNER'),
      {
        receiptId: 'receipt:labor-2',
        role: 'LABOR_OWNER',
        approverRef: 'actor:labor_owner',
        protocolSha256: PROTOCOL.sha256,
        fieldIds: ['human_burden', 'rights_safety_guardrail'],
      },
    ];
    const result = evaluated(input);
    const receiptBlockers = result.blockers.filter((b) =>
      b.startsWith('RECEIPT_'),
    );
    expect(receiptBlockers).toEqual(['RECEIPT_MISSING:PRIVACY_OWNER']);
  });

  it('treats a receipt whose digest does not match the reviewed protocol as absent', () => {
    const input = complete();
    input.receipts = receipts().map((r) =>
      r.role === 'SAFEGUARDING_OWNER'
        ? { ...r, protocolSha256: digest('7') }
        : r,
    );
    const result = evaluated(input);
    expect(result.blockers).toContain(
      'RECEIPT_STALE:receipt:safeguarding_owner',
    );
    expect(result.blockers).toContain('RECEIPT_MISSING:SAFEGUARDING_OWNER');
    expectNothingGranted(result);
  });

  it('never emits an approved disposition, claim permission or activation authority from any input', () => {
    expect(DISPOSITIONS).not.toContain('APPROVED');
    expect(DISPOSITIONS).not.toContain('APPROVED_REQUIREMENT');
    const variants: unknown[] = [
      complete(),
      { ...complete(), study: passingStudy() },
    ];
    for (const fieldId of PROTOCOL_FIELDS) {
      const input = complete();
      input.fields = PROTOCOL_FIELDS.filter((id) => id !== fieldId).map(
        definedField,
      );
      variants.push(input);
    }
    for (const role of COMPETENT_OWNER_ROLES) {
      const input = complete();
      input.receipts = receipts().filter((r) => r.role !== role);
      variants.push(input);
    }
    variants.push(null, 42, 'approved', [], {
      policyVersion: 'bp-pilot-outcome-policy/2',
    });
    let evaluatedCount = 0;
    for (const variant of variants) {
      const result = evaluateCanonicalControlsPolicy(variant);
      expectNothingGranted(result);
      if (result.kind === 'EVALUATED') {
        evaluatedCount += 1;
        expect(DISPOSITIONS).toContain(result.disposition);
        expect(result.blockers[result.blockers.length - 1]).toBe(
          APPROVAL_IS_A_GOVERNED_REGISTER_ACT,
        );
      }
    }
    // Non-vacuity: the output-domain check really evaluated inputs.
    expect(evaluatedCount).toBeGreaterThanOrEqual(16);
    // The fully evidenced protocol still awaits the human register act.
    const best = evaluated(complete());
    expect(best.disposition).toBe('EVIDENCE_COMPLETE_AWAITING_APPROVAL');
    expect(best.blockers).toEqual([APPROVAL_IS_A_GOVERNED_REGISTER_ACT]);
  });

  it('accepts no instrument, status set, country or cohort field', () => {
    for (const key of [
      'instrument',
      'attendanceStatuses',
      'country',
      'cohort',
    ]) {
      const result = evaluateCanonicalControlsPolicy({
        ...complete(),
        [key]: 'attendance',
      });
      expect(result).toMatchObject({
        kind: 'REJECTED',
        code: 'FORBIDDEN_SELECTOR_FIELD',
        path: `input.${key}`,
      });
      expectNothingGranted(result);
    }
    expect(FORBIDDEN_SELECTOR_KEYS).toEqual(
      expect.arrayContaining([
        'instrument',
        'attendanceStatuses',
        'country',
        'cohort',
      ]),
    );
    const result = evaluated(complete());
    for (const key of [
      'instrument',
      'attendanceStatuses',
      'country',
      'cohort',
      'pilot',
    ]) {
      expect(Object.keys(result)).not.toContain(key);
    }
  });
});

describe('canonical controls policy helper input boundary (FR-012)', () => {
  it('fails closed on an unknown policy version with no partial result', () => {
    const result = evaluateCanonicalControlsPolicy({
      ...complete(),
      policyVersion: 'bp-pilot-outcome-policy/2',
    });
    expect(result).toEqual({
      kind: 'REJECTED',
      code: 'UNSUPPORTED_POLICY_VERSION',
      path: 'input.policyVersion',
      claimsPermitted: false,
      implementationJustified: false,
      activationAuthorized: false,
    });
  });

  it('rejects unknown and duplicate fields, malformed digests and oversized input', () => {
    const unknownField = complete();
    unknownField.fields = [{ fieldId: 'effect_size', state: 'TBD' }];
    expect(evaluateCanonicalControlsPolicy(unknownField)).toMatchObject({
      code: 'UNKNOWN_FIELD',
    });

    const duplicate = complete();
    duplicate.fields = [
      definedField('primary_outcome'),
      definedField('primary_outcome'),
    ];
    expect(evaluateCanonicalControlsPolicy(duplicate)).toMatchObject({
      code: 'DUPLICATE_FIELD',
    });

    const badDigest = complete();
    badDigest.reviewedProtocol = { id: PROTOCOL.id, sha256: 'not-a-digest' };
    expect(evaluateCanonicalControlsPolicy(badDigest)).toMatchObject({
      code: 'MALFORMED_INPUT',
      path: 'input.reviewedProtocol.sha256',
    });

    const oversized = complete();
    oversized.receipts = Array.from({ length: MAX_RECEIPTS + 1 }, (_, i) => ({
      ...receipts()[0],
      receiptId: `receipt:${i}`,
    }));
    expect(evaluateCanonicalControlsPolicy(oversized)).toMatchObject({
      code: 'INPUT_TOO_LARGE',
    });

    expect(
      evaluateCanonicalControlsPolicy({ ...complete(), extra: 1 }),
    ).toMatchObject({
      code: 'UNKNOWN_FIELD',
      path: 'input.extra',
    });
  });

  it('keeps an unknown guardrail observation unknown, never a pass', () => {
    const input = complete();
    const study = passingStudy() as Record<string, unknown>;
    const stops = { ...(study.stopConditions as Record<string, string>) };
    delete stops.INACCESSIBLE_EXCLUSION;
    input.study = { ...study, stopConditions: stops };
    const result = evaluated(input);
    expect(result.blockers).toContain(
      'STOP_CONDITION_UNKNOWN:INACCESSIBLE_EXCLUSION',
    );
    expect(result.stoppedBy).toEqual([]);
  });

  it('is deterministic for the same input and version', () => {
    const input = { ...complete(), study: passingStudy() };
    expect(evaluateCanonicalControlsPolicy(input)).toEqual(
      evaluateCanonicalControlsPolicy(JSON.parse(JSON.stringify(input))),
    );
  });

  it('is a pure module with no import, I/O, clock or environment access', () => {
    // Resolved through the TypeScript AST, not a substring match: the module
    // declares no import or require, and references no process, Date, fetch
    // or console identifier.
    const file = join(__dirname, 'graph-canonical-controls-policy-helper.ts');
    const source = ts.createSourceFile(
      file,
      readFileSync(file, 'utf8'),
      ts.ScriptTarget.ES2022,
      true,
    );
    const imports = source.statements.filter(
      (statement) =>
        ts.isImportDeclaration(statement) ||
        ts.isImportEqualsDeclaration(statement),
    );
    expect(imports).toEqual([]);
    const banned = new Set([
      'process',
      'Date',
      'fetch',
      'console',
      'require',
      'setTimeout',
    ]);
    const found: string[] = [];
    let identifiers = 0;
    const visit = (node: ts.Node): void => {
      if (ts.isIdentifier(node)) {
        identifiers += 1;
        if (banned.has(node.text)) found.push(node.text);
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
    expect(identifiers).toBeGreaterThan(200);
    expect(found).toEqual([]);
  });
});

// Row-id index for the P5 tracker: each row names the case(s) proving it.
describe('feature 97 row coverage (FR-002..FR-012, US-97.1, US-97.2, US-97.4, US-97.6)', () => {
  it('BP-PILOT-OUTCOME-001 FR-002: retains exactly the nine section 1.1 fields and treats an omitted one as TBD', () => {
    expect(PROTOCOL_FIELDS).toHaveLength(9);
    const input = complete();
    input.fields = PROTOCOL_FIELDS.slice(1).map(definedField);
    const result = evaluated(input);
    expect(Object.keys(result.fieldStatus)).toEqual([...PROTOCOL_FIELDS]);
    expect(result.blockers).toContain(`FIELD_TBD:${PROTOCOL_FIELDS[0]}`);
  });

  it('BP-PILOT-OUTCOME-001 FR-003: blocks on missing discovery evidence for the journey and the burden', () => {
    const input = complete();
    input.discoveryEvidence = [];
    const result = evaluated(input);
    expect(result.disposition).toBe('ROADMAP_CANDIDATE');
    expect(result.blockers).toEqual(
      expect.arrayContaining([
        'DISCOVERY_EVIDENCE_MISSING:JOURNEY_IS_REAL',
        'DISCOVERY_EVIDENCE_MISSING:BURDEN_IS_REAL',
      ]),
    );
  });

  it('BP-PILOT-OUTCOME-001 FR-004: refuses implementer self-certification of independent review', () => {
    const input = complete();
    input.receipts = receipts().map((r) =>
      r.role === 'INDEPENDENT_REVIEWER'
        ? { ...r, approverRef: IMPLEMENTER }
        : r,
    );
    expect(evaluated(input).blockers).toContain(
      'INDEPENDENT_REVIEW_SELF_CERTIFIED',
    );
  });

  it('BP-PILOT-OUTCOME-001 FR-005: requires every competent owner and the product owner', () => {
    const PO = 'RECEIPT_MISSING:PRODUCT_OWNER_PROTOCOL_AND_ADVERSE_STOP';
    const result = evaluated({ ...complete(), receipts: [] });
    expect(result.blockers).toContain(PO);
    for (const role of COMPETENT_OWNER_ROLES) {
      expect(result.blockers).toContain(`RECEIPT_MISSING:${role}`);
    }
    // A product-owner receipt that does not cover the adverse stop rules.
    const partial = complete();
    partial.receipts = receipts().map((r) =>
      r.role === 'PRODUCT_OWNER' ? { ...r, coversAdverseStopRules: false } : r,
    );
    expect(evaluated(partial).blockers).toContain(PO);
    // Positive: a complete receipt set carries no RECEIPT_MISSING blocker.
    expect(
      evaluated(complete()).blockers.filter((b) =>
        b.startsWith('RECEIPT_MISSING:'),
      ),
    ).toEqual([]);
  });

  it('BP-PILOT-OUTCOME-001 FR-006: every falsification trigger returns the hypothesis to discovery', () => {
    expect(evaluated(complete()).disposition).not.toBe(
      'FALSIFIED_RETURNED_TO_DISCOVERY',
    );
    expect(FALSIFICATION_TRIGGERS).toHaveLength(5);
    for (const trigger of FALSIFICATION_TRIGGERS) {
      const input = complete();
      const study = passingStudy();
      study.triggers[trigger] = 'YES';
      input.study = study;
      const result = evaluated(input);
      expect(result.disposition).toBe('FALSIFIED_RETURNED_TO_DISCOVERY');
      expect(result.falsifiedBy).toEqual([trigger]);
      expect(result.blockers).toContain(`FALSIFIED:${trigger}`);
      // A stop condition beats this trigger.
      study.stopConditions.COERCIVE_MONITORING = 'YES';
      expect(evaluated(input).disposition).toBe('STOPPED');
    }
  });

  it('BP-PILOT-OUTCOME-001 FR-007: every confirmed severe breach or zero-tolerance state stops the pilot and beats falsification', () => {
    expect(STOP_CONDITIONS).toHaveLength(7);
    for (const condition of STOP_CONDITIONS) {
      const input = complete();
      const study = passingStudy();
      study.stopConditions[condition] = 'YES';
      input.study = study;
      const result = evaluated(input);
      expect(result.disposition).toBe('STOPPED');
      expect(result.stoppedBy).toEqual([condition]);
      expect(result.blockers).toContain(`STOPPED:${condition}`);
      for (const trigger of FALSIFICATION_TRIGGERS)
        study.triggers[trigger] = 'YES';
      const both = evaluated(input);
      expect(both.disposition).toBe('STOPPED');
      expect(both.falsifiedBy).toEqual([...FALSIFICATION_TRIGGERS]);
    }
  });

  it('BP-PILOT-OUTCOME-001 FR-008: rejects a decision rule absent from the protocol or differing from its digest as post-hoc', () => {
    const absent = complete();
    absent.fields = PROTOCOL_FIELDS.filter((id) => id !== 'decision_rule').map(
      definedField,
    );
    absent.study = passingStudy();
    expect(evaluated(absent).blockers).toContain('POST_HOC_DECISION_RULE');

    const changed = complete();
    changed.study = { ...passingStudy(), decisionRuleSha256: digest('9') };
    const result = evaluated(changed);
    expect(result.blockers).toContain('POST_HOC_DECISION_RULE');
    expect(result.disposition).not.toBe('EVIDENCE_COMPLETE_AWAITING_APPROVAL');

    const fixed = complete();
    fixed.study = passingStudy();
    expect(evaluated(fixed).blockers).not.toContain('POST_HOC_DECISION_RULE');
  });

  it('BP-PILOT-OUTCOME-001 FR-009: lists the exact missing prerequisites with ROADMAP_CANDIDATE and no claims', () => {
    const tail = [
      'RECEIPT_MISSING:PRODUCT_OWNER_PROTOCOL_AND_ADVERSE_STOP',
      'RECEIPT_MISSING:INDEPENDENT_RECOMPUTATION',
      ...COMPETENT_OWNER_ROLES.map((role) => `RECEIPT_MISSING:${role}`),
      'APPROVAL_IS_A_GOVERNED_REGISTER_ACT',
    ];
    const tbd = PROTOCOL_FIELDS.map((id) => `FIELD_TBD:${id}`);
    const result = evaluated({ ...complete(), fields: [], receipts: [] });
    expect(result.disposition).toBe('ROADMAP_CANDIDATE');
    expect(result.blockers).toEqual([...tbd, ...tail]);
    expectNothingGranted(result);

    const noDiscovery = evaluated({
      ...complete(),
      fields: [],
      receipts: [],
      discoveryEvidence: [],
    });
    expect(noDiscovery.blockers).toEqual([
      ...tbd,
      'DISCOVERY_EVIDENCE_MISSING:JOURNEY_IS_REAL',
      'DISCOVERY_EVIDENCE_MISSING:BURDEN_IS_REAL',
      ...tail,
    ]);
  });

  it('BP-PILOT-OUTCOME-001 FR-010: rejects every forbidden selector key by name', () => {
    expect(Array.from(FORBIDDEN_SELECTOR_KEYS).length).toBeGreaterThan(0);
    for (const key of FORBIDDEN_SELECTOR_KEYS) {
      expect(
        evaluateCanonicalControlsPolicy({ ...complete(), [key]: true }),
      ).toMatchObject({
        kind: 'REJECTED',
        code: 'FORBIDDEN_SELECTOR_FIELD',
      });
    }
  });

  it('BP-PILOT-OUTCOME-001 FR-012: output carries only literal-false grant flags and fails closed on unknown version or malformed input', () => {
    const result = evaluated(complete());
    const flags: [false, false, false] = [
      result.claimsPermitted,
      result.implementationJustified,
      result.activationAuthorized,
    ];
    expect(flags).toEqual([false, false, false]);

    const badVersion = evaluateCanonicalControlsPolicy({
      ...complete(),
      policyVersion: 'bp-pilot-outcome-policy/2',
    });
    expect(badVersion).toMatchObject({
      kind: 'REJECTED',
      code: 'UNSUPPORTED_POLICY_VERSION',
    });
    expectNothingGranted(badVersion);
    for (const malformed of [
      null,
      { ...complete(), fields: 'not-a-list' },
      { ...complete(), reviewedProtocol: null },
    ]) {
      const rejected = evaluateCanonicalControlsPolicy(malformed);
      expect(rejected).toMatchObject({ kind: 'REJECTED' });
      expectNothingGranted(rejected);
    }
    expect(evaluateCanonicalControlsPolicy(null)).toMatchObject({
      code: 'MALFORMED_INPUT',
    });
    expect(DISPOSITIONS.some((d) => /APPROV(ED|E)$/.test(d))).toBe(false);
  });
});
