// Clause: INV-VERIFY-012 / INV-VERIFY-024 - D5 acceptance for CANONICAL-CONTROLS.
// Spec: features/feature-97-canonical-controls.md (US-97.1..US-97.6, FR-011,
// FR-014, FR-015, FR-016, R-2).
//
// The canonical backend battery mounts only backend/, so the governed inputs
// (register row, release profile, PRODUCT_SPEC section 1.1 and this feature's
// applicability table) are carried as an extracted snapshot in
// graph-canonical-controls-governed.helper.ts (no new fixture file: the graph
// declares only this spec under new_paths). The live repository files are
// re-extracted and compared with the snapshot by
// graph-canonical-controls-acceptance.repo-contract.test.ts at gate [84]
// (INV-VERIFY-097), where an absent file throws instead of skipping.
import {
  GOVERNED,
  HYPOTHESIS,
  extractFeatureSpecApplicability,
  extractProfileMentions,
  extractProductSpecFieldLabels,
  extractRegister,
  snapshot,
} from './graph-canonical-controls-governed.helper';
import {
  CANONICAL_CONTROLS_POLICY_VERSION,
  COMPETENT_OWNER_ROLES,
  DISPOSITIONS,
  FALSIFICATION_TRIGGERS,
  PROTOCOL_FIELDS,
  PROTOCOL_FIELD_LABELS,
  STOP_CONDITIONS,
  evaluateCanonicalControlsPolicy,
  type CanonicalControlsEvaluation,
} from './graph-canonical-controls-policy-helper';

// ----------------------------------------------------------------- checks

const CELL_COLUMNS = Array.from(
  { length: 13 },
  (_, i) => `BP_GLOBAL_AC_${String(i + 1).padStart(3, '0')}`,
);

function registerCells(header: string, row: string): Record<string, string> {
  const names = header.split(',');
  const values = row.split(',');
  if (names.length !== values.length)
    throw new Error('register row width mismatch');
  return Object.fromEntries(names.map((name, i) => [name, values[i]]));
}

/** Expand "007, 010..013" into ["007", "010", "011", "012", "013"]. */
function expandIds(list: string): string[] {
  return list.split(',').flatMap((part) => {
    const [from, to] = part.trim().split('..');
    if (to === undefined) return [from];
    const ids: string[] = [];
    for (let n = Number(from); n <= Number(to); n += 1)
      ids.push(String(n).padStart(3, '0'));
    return ids;
  });
}

/**
 * FR-014: compare every register cell with the reviewed specification table
 * and name each mismatch; also refuse a bare N/A (only N/A:<receipt> is valid).
 */
function registerMismatches(
  cells: Record<string, string>,
  applicability: string,
): string[] {
  const columns = applicability.split('|').map((part) => part.trim());
  const expected: Record<string, string> = {};
  for (const id of expandIds(columns[3]))
    expected[`BP_GLOBAL_AC_${id}`] = 'APPLIES';
  for (const id of expandIds(columns[4]))
    expected[`BP_GLOBAL_AC_${id}`] = 'PENDING';
  const mismatches: string[] = [];
  for (const column of CELL_COLUMNS) {
    const actual = cells[column];
    if (
      actual === 'N/A' ||
      (actual?.startsWith('N/A') && !/^N\/A:\S+$/.test(actual))
    ) {
      mismatches.push(`${column}: bare N/A`);
    } else if (actual !== expected[column]) {
      mismatches.push(
        `${column}: register ${actual} vs spec ${expected[column]}`,
      );
    }
  }
  return mismatches;
}

const digest = (seed: string) => seed.repeat(64).slice(0, 64);

/** An engineering-complete input: every field, discovery fact and receipt. */
function engineeringInput(): Record<string, unknown> {
  const protocolSha = digest('a');
  return {
    policyVersion: CANONICAL_CONTROLS_POLICY_VERSION,
    reviewedProtocol: { id: 'protocol:acceptance', sha256: protocolSha },
    implementerRef: 'actor:implementer',
    fields: PROTOCOL_FIELDS.map((fieldId) => ({
      fieldId,
      state: 'DEFINED',
      evidence: {
        id: `evidence:${fieldId}`,
        sha256: digest(fieldId === 'decision_rule' ? 'b' : 'c'),
      },
    })),
    discoveryEvidence: [
      {
        kind: 'JOURNEY_IS_REAL',
        evidence: { id: 'discovery:journey', sha256: digest('d') },
      },
      {
        kind: 'BURDEN_IS_REAL',
        evidence: { id: 'discovery:burden', sha256: digest('e') },
      },
    ],
    receipts: [
      {
        receiptId: 'r:po',
        role: 'PRODUCT_OWNER',
        approverRef: 'actor:po',
        protocolSha256: protocolSha,
        coversAdverseStopRules: true,
      },
      {
        receiptId: 'r:ir',
        role: 'INDEPENDENT_REVIEWER',
        approverRef: 'actor:ir',
        protocolSha256: protocolSha,
        sourceDataSha256: digest('f'),
        recomputationMatched: true,
      },
      ...COMPETENT_OWNER_ROLES.map((role) => ({
        receiptId: `r:${role}`,
        role,
        approverRef: `actor:${role}`,
        protocolSha256: protocolSha,
        fieldIds: ['rights_safety_guardrail'],
      })),
    ],
  };
}

const studyWith = (trigger?: string) => ({
  decisionRuleSha256: digest('b'),
  triggers: Object.fromEntries(
    FALSIFICATION_TRIGGERS.map((t) => [t, t === trigger ? 'YES' : 'NO']),
  ),
  stopConditions: Object.fromEntries(STOP_CONDITIONS.map((s) => [s, 'NO'])),
});

const evaluate = (input: unknown): CanonicalControlsEvaluation => {
  const result = evaluateCanonicalControlsPolicy(input);
  if (result.kind !== 'EVALUATED') throw new Error(`rejected: ${result.code}`);
  return result;
};

describe('canonical controls acceptance (BP-PILOT-OUTCOME-AC-001)', () => {
  it('returns the hypothesis to discovery on a falsification trigger and never approves it from engineering input', () => {
    // Engineering input alone (every field, receipt and a passing study) is
    // never an approval: the register act stays outstanding.
    const passing = evaluate({ ...engineeringInput(), study: studyWith() });
    expect(passing.disposition).toBe('EVIDENCE_COMPLETE_AWAITING_APPROVAL');
    expect(passing.blockers).toEqual(['APPROVAL_IS_A_GOVERNED_REGISTER_ACT']);
    expect([
      passing.claimsPermitted,
      passing.implementationJustified,
      passing.activationAuthorized,
    ]).toEqual([false, false, false]);

    let falsifiedCount = 0;
    for (const trigger of FALSIFICATION_TRIGGERS) {
      const result = evaluate({
        ...engineeringInput(),
        study: studyWith(trigger),
      });
      expect(result.disposition).toBe('FALSIFIED_RETURNED_TO_DISCOVERY');
      expect(result.falsifiedBy).toEqual([trigger]);
      expect(result.claimsPermitted).toBe(false);
      expect(result.activationAuthorized).toBe(false);
      falsifiedCount += 1;
    }
    expect(falsifiedCount).toBe(5);
  });

  it('keeps FIRST_SCHOOL_PORTAL_V1 free of any outcome hypothesis row or reference', () => {
    // FR-011: the only permitted mention is the sentence recording its absence.
    expect(snapshot.profileMentions).toHaveLength(1);
    expect(snapshot.profileMentions[0]).toMatch(
      /is not referenced, because this release claims no outcome\.$/,
    );
    expect(snapshot.profileMentions[0]).not.toMatch(/\|/);
    // The register row belongs to the pilot template, never the first school.
    const cells = registerCells(snapshot.registerHeader, snapshot.registerRow);
    expect(cells.profile_id).toBe('PILOT_TEMPLATE_UNAPPROVED');
    expect(cells.profile_id).not.toBe('FIRST_SCHOOL_PORTAL_V1');
    expect(cells.disposition).toBe('ROADMAP_CANDIDATE');
  });

  it('keeps the register row ROADMAP_CANDIDATE with 8 PENDING and 5 APPLIES cells and no bare N/A', () => {
    const cells = registerCells(snapshot.registerHeader, snapshot.registerRow);
    expect(cells).toMatchObject({
      schema_version: '1',
      profile_id: 'PILOT_TEMPLATE_UNAPPROVED',
      record_kind: 'CONTROL_PREREQUISITE',
      requirement_id: HYPOTHESIS,
      acceptance_ids: 'BP-PILOT-OUTCOME-AC-001',
      source_class: 'INDEPENDENT_PRODUCT_HYPOTHESIS_PENDING_EVIDENCE',
      disposition: 'ROADMAP_CANDIDATE',
    });
    const values = CELL_COLUMNS.map((column) => cells[column]);
    expect(values).toHaveLength(13);
    expect(values.filter((v) => v === 'PENDING')).toHaveLength(8);
    expect(values.filter((v) => v === 'APPLIES')).toHaveLength(5);
    expect(values.filter((v) => v?.startsWith('N/A'))).toHaveLength(0);
    expect(
      registerMismatches(cells, snapshot.featureSpecApplicability),
    ).toEqual([]);
  });

  it('fails when a register cell differs from the reviewed specification', () => {
    const cells = registerCells(snapshot.registerHeader, snapshot.registerRow);
    expect(
      registerMismatches(cells, snapshot.featureSpecApplicability),
    ).toEqual([]);
    // Positive controls: one flipped cell and one bare N/A are each named.
    const flipped = { ...cells, BP_GLOBAL_AC_001: 'APPLIES' };
    expect(
      registerMismatches(flipped, snapshot.featureSpecApplicability),
    ).toEqual(['BP_GLOBAL_AC_001: register APPLIES vs spec PENDING']);
    const bare = { ...cells, BP_GLOBAL_AC_005: 'N/A' };
    expect(registerMismatches(bare, snapshot.featureSpecApplicability)).toEqual(
      ['BP_GLOBAL_AC_005: bare N/A'],
    );
    // Restoring the cell makes the check pass again.
    expect(
      registerMismatches(
        { ...flipped, BP_GLOBAL_AC_001: 'PENDING' },
        snapshot.featureSpecApplicability,
      ),
    ).toEqual([]);
  });

  it('keeps the helper field list identical to PRODUCT_SPEC section 1.1', () => {
    // R-2: the nine helper fields drift from the spec table only together.
    expect(snapshot.productSpecFieldLabels).toHaveLength(9);
    expect(PROTOCOL_FIELDS.map((id) => PROTOCOL_FIELD_LABELS[id])).toEqual(
      snapshot.productSpecFieldLabels,
    );
  });

  it('extracts the governed snapshot from its own shape', () => {
    // The extractors are proven on the snapshot shapes here, in the mount. The
    // same four extractors run over the live repository files in
    // graph-canonical-controls-acceptance.repo-contract.test.ts (gate [84]),
    // which asserts the live extraction equals this snapshot.
    expect(
      extractRegister(`${snapshot.registerHeader}\n${snapshot.registerRow}`),
    ).toEqual({
      registerHeader: snapshot.registerHeader,
      registerRow: snapshot.registerRow,
    });
    expect(
      extractProductSpecFieldLabels(
        [
          '### 1.1 Pilot outcome hypothesis',
          ...snapshot.productSpecFieldLabels.map(
            (label) => `| ${label} | measurement |`,
          ),
          '`BP-PILOT-OUTCOME-AC-001` decision rule',
        ].join('\n'),
      ),
    ).toEqual(snapshot.productSpecFieldLabels);
    expect(
      extractFeatureSpecApplicability(
        `header\n${snapshot.featureSpecApplicability}\nfooter`,
      ),
    ).toBe(snapshot.featureSpecApplicability);
    expect(extractProfileMentions(`a. ${HYPOTHESIS} x.\nb.`)).toEqual([
      `${HYPOTHESIS} x.`,
    ]);
    expect(extractProfileMentions(snapshot.profileMentions.join(' '))).toEqual(
      snapshot.profileMentions,
    );
    expect(expandIds('007, 010..013')).toEqual([
      '007',
      '010',
      '011',
      '012',
      '013',
    ]);
    // The governed paths remain the repository-relative names the moved test
    // reads; this asserts the list cannot silently lose a key.
    expect(Object.keys(GOVERNED).sort()).toEqual([
      'featureSpec',
      'productSpec',
      'profile',
      'register',
    ]);
  });
});

// Row-id index for the P5 tracker.
describe('feature 97 row coverage (FR-001, FR-011, FR-014, FR-015, FR-016, US-97.3, US-97.5)', () => {
  it('BP-PILOT-OUTCOME-001 FR-001: keeps the hypothesis ROADMAP_CANDIDATE with no approval in any output', () => {
    const result = evaluate({ ...engineeringInput(), fields: [] });
    expect(result.disposition).toBe('ROADMAP_CANDIDATE');
    expect(result.claimsPermitted).toBe(false);

    const complete = evaluate(engineeringInput());
    expect(complete.disposition).toBe('EVIDENCE_COMPLETE_AWAITING_APPROVAL');
    expect(complete.blockers).toContain('APPROVAL_IS_A_GOVERNED_REGISTER_ACT');
    expect([
      complete.claimsPermitted,
      complete.implementationJustified,
      complete.activationAuthorized,
    ]).toEqual([false, false, false]);
    expect(DISPOSITIONS.some((d) => /APPROV(ED|E)$/.test(d))).toBe(false);
  });

  it('BP-PILOT-OUTCOME-001 FR-011 NOT_PROVEN: snapshot only, release profile lives outside the backend mount, the profile names the hypothesis only to record its absence', () => {
    expect(snapshot.profileMentions.join(' ')).not.toMatch(
      /efficacy|time-saving|adoption|saves/i,
    );
    expect(snapshot.profileMentions[0]).toContain('is not referenced');
  });

  it('BP-PILOT-OUTCOME-001 FR-014 NOT_PROVEN: snapshot only, register CSV lives outside the backend mount, a bare N/A is refused and N/A:<receipt> is the only valid N/A form', () => {
    const cells = registerCells(snapshot.registerHeader, snapshot.registerRow);
    expect(
      registerMismatches(
        { ...cells, BP_GLOBAL_AC_002: 'N/A' },
        snapshot.featureSpecApplicability,
      ),
    ).toEqual(['BP_GLOBAL_AC_002: bare N/A']);
    expect(
      registerMismatches(
        { ...cells, BP_GLOBAL_AC_002: 'N/A:' },
        snapshot.featureSpecApplicability,
      ),
    ).toEqual(['BP_GLOBAL_AC_002: bare N/A']);
  });

  it('BP-PILOT-OUTCOME-001 FR-015: accepts no learner, guardian or staff record in the helper input', () => {
    for (const key of [
      'learnerId',
      'guardianId',
      'staffId',
      'attendanceRecords',
    ]) {
      expect(
        evaluateCanonicalControlsPolicy({ ...engineeringInput(), [key]: 'x' }),
      ).toMatchObject({
        kind: 'REJECTED',
        code: 'UNKNOWN_FIELD',
      });
    }
  });

  it('BP-PILOT-OUTCOME-001 FR-016: US-97.5 every controlling check here has a positive control', () => {
    const cells = registerCells(snapshot.registerHeader, snapshot.registerRow);
    let detected = 0;
    for (const column of CELL_COLUMNS) {
      const flipped = {
        ...cells,
        [column]: cells[column] === 'PENDING' ? 'APPLIES' : 'PENDING',
      };
      if (
        registerMismatches(flipped, snapshot.featureSpecApplicability)
          .length === 1
      )
        detected += 1;
    }
    expect(detected).toBe(13);
  });
});
