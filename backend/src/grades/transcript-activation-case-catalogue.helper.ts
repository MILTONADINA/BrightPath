import type { EvidenceCase } from './transcript-activation-evidence.helper';

/**
 * FR-027 (BP-BLUEPRINT-0594-001): each pre-activation evidence case defines the expected
 * authoritative result or denial, the observable signal, the containment and the
 * operator/user recovery. The catalogue is keyed by case code, one entry per case. A
 * case that has no entry is reported failed (deny by default), so a new case cannot
 * reach `passed` without its FR-027 definition.
 *
 * Signals name only coded responses and report fields that the backend actually emits;
 * no metric or alert is claimed here that is not implemented.
 */

export interface CaseRecovery {
  /** What an authorized operator (registrar, issuer custodian) does. */
  operator: string;
  /** What the requester or learner sees and may do. */
  user: string;
}

export interface CaseCatalogueEntry {
  expected: string;
  signal: string;
  containment: string;
  recovery: CaseRecovery;
}

export type CataloguedEvidenceCase = EvidenceCase & CaseCatalogueEntry;

const REPORT =
  'GET /grades/transcript-activation-evidence lists the case in `blocking`';
const GATE =
  'official issuance is refused 409 TRANSCRIPT.ACTIVATION.NOT_EVIDENCED while this case is not passed';
const USER_WAIT =
  'the official transcript request stays open; an unofficial or interim projection remains available where already permitted';

export const ACTIVATION_CASE_CATALOGUE: Readonly<
  Record<string, CaseCatalogueEntry>
> = Object.freeze({
  'FR026.boundary.integer_and_decimal': {
    expected:
      'every integer and decimal endpoint input maps to the band its declared inclusive/exclusive bounds name; no band is guessed',
    signal: `${REPORT} with the mismapped inputs; a scale with a gap or overlap is refused 422 GRADING.SCALE.GAP / GRADING.SCALE.OVERLAP`,
    containment: GATE,
    recovery: {
      operator:
        'correct the grading scale bounds as a new scale version, then re-run the evidence report',
      user: USER_WAIT,
    },
  },
  'FR026.rounding.declared_stage_only': {
    expected:
      'rounding is applied only at the declared stage, places and mode; an undeclared rounding rule never changes a band',
    signal: `${REPORT} with the rounded value and both band labels`,
    containment: GATE,
    recovery: {
      operator:
        'declare the rounding stage on a new scale version (never edit the historical one), then re-run the evidence report',
      user: USER_WAIT,
    },
  },
  'FR026.credits.zero_or_missing': {
    expected:
      'zero and missing credits contribute no weight; the GPA is computed from the remaining weighted results only',
    signal: `${REPORT} with the computed credits and GPA; an incomplete rule is refused 422 GPA.RULE.INCOMPLETE naming the missing element`,
    containment: `${GATE}; a refused GPA publication writes nothing and names retained_projection_id`,
    recovery: {
      operator:
        'record the missing credit values or complete the GPA rule, then publish a new projection version',
      user: USER_WAIT,
    },
  },
  'FR026.scale.missing_or_withdrawn': {
    expected:
      'with no scale in force no points are produced and the calculation is refused; a scale is never inferred',
    signal: `${REPORT}; GPA publication is refused 422 GRADING.SCALE.NOT_CONFIGURED with retained_projection_id`,
    containment: `${GATE}; the last valid GPA projection stays readable for authorized correction`,
    recovery: {
      operator:
        'approve and publish a grading scale version, then publish a new GPA projection',
      user: USER_WAIT,
    },
  },
  'FR026.snapshot.replay_content_address': {
    expected:
      'the same frozen rule, scale and result set gives the same content address in any read order',
    signal: `${REPORT}; a source that changes during a GPA generation is refused 409 GPA.PROJECTION.SOURCE_MISMATCH naming the original generation`,
    containment: `${GATE}; a mismatched generation writes nothing and never overwrites or mixes a prior version`,
    recovery: {
      operator:
        'publish again with a new intent_id; the new version supersedes the retained one with lineage',
      user: USER_WAIT,
    },
  },
  'FR026.signing.historical_key_verifies': {
    expected:
      'bytes signed with a superseded key version verify with that historical key version',
    signal: `${REPORT}; verification reports the actual key version used`,
    containment: GATE,
    recovery: {
      operator:
        'restore the historical public key version from the append-only key log; never re-sign historical bytes',
      user: 'a previously issued transcript keeps its verification status and supersession linkage',
    },
  },
  'FR026.signing.substitution_and_tamper_refused': {
    expected:
      'a substituted key or altered bytes never validate; the digest is sha256 over the exact bytes',
    signal: `${REPORT}; issuance stops 409 TRANSCRIPT.SIGNATURE.INVALID and the issuance record read stops 409 TRANSCRIPT.ISSUANCE.DIGEST_MISMATCH`,
    containment: `${GATE}; affected issuance stops pending authorized key or artifact recovery`,
    recovery: {
      operator:
        'revoke the suspect key version, rotate to a new approved key and reissue with supersession linkage',
      user: 'the affected artifact is not delivered; a reissued transcript is supplied after recovery',
    },
  },
  'FR026.signing.revocation_and_supersession_state': {
    expected:
      'a key version followed by a later version is superseded; a revoked version is refused for new signing (TRANSCRIPT.KEY.REVOKED)',
    signal: `${REPORT} with the derived key state`,
    containment: `${GATE}; a revoked or superseded key never signs a current issue`,
    recovery: {
      operator:
        'activate the approved successor key version through the key-custody lane, then re-run the evidence report',
      user: USER_WAIT,
    },
  },
  'FR026.snapshot.repeat_correction_race': {
    expected:
      'a repeat/replacement or correction racing snapshot generation produces one complete single-version artifact or an explicit 409 (TRANSCRIPT.ISSUANCE.CONCURRENT)',
    signal: `${REPORT} as not_evidenced until a database-backed concurrent run is recorded`,
    containment: GATE,
    recovery: {
      operator:
        'record a database-backed concurrent run as evidence (open question 5); until then keep official issuance disabled',
      user: USER_WAIT,
    },
  },
  'FR026.appeal.identity_conflict_and_publication_race': {
    expected:
      'only the current permitted identity, exception and reviewer are admitted; a conflict is refused (APPEAL.REVIEWER.CONFLICT, APPEAL.EXCEPTION.CONFLICT, STANDING.APPEAL.DEADLINE_PASSED) with an immutable outcome',
    signal: `${REPORT} as not_evidenced until a database-backed concurrent run is recorded`,
    containment: GATE,
    recovery: {
      operator:
        'record a database-backed concurrent run as evidence (open question 5); reconcile affected standing and transcript projections without erasing the original',
      user: 'the appeal keeps its reasoned notice; no approval is invented',
    },
  },
});

/** FR-027: attach the catalogue entry to a case; a case with no entry fails closed. */
export function catalogueCase(evidence: EvidenceCase): CataloguedEvidenceCase {
  const entry = ACTIVATION_CASE_CATALOGUE[evidence.code];
  if (!entry) {
    return {
      ...evidence,
      status: 'failed',
      detail: `no FR-027 catalogue entry for ${evidence.code}; ${evidence.detail}`,
      expected: 'undefined',
      signal: REPORT,
      containment: GATE,
      recovery: {
        operator: 'define the FR-027 catalogue entry for this case',
        user: USER_WAIT,
      },
    };
  }
  return { ...evidence, ...entry };
}

export function catalogueCases(
  cases: EvidenceCase[],
): CataloguedEvidenceCase[] {
  return cases.map(catalogueCase);
}
