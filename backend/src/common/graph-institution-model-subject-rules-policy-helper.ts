/**
 * BPB-INSTITUTION-MODEL D2 - subject policy and versioned rule verdicts.
 *
 * Pure functions with NO I/O: no Prisma client, no Nest, no clock, no network.
 * Services gather the exact selected versions from tenant- and leaf-scoped
 * queries and ask this module for the verdict. Every verdict is DENY BY
 * DEFAULT: a missing selected version, a mismatched authority or absent
 * evidence refuses; nothing is ever filled from an example, a regulator name
 * (for example NITA), an illustrated threshold, a default composition, a
 * default duration or a default grade scale.
 *
 * Spec: features/feature-62-institution-model.md FR-005 (BP-BLUEPRINT-0497),
 * FR-006 (0498), FR-007 (0499), FR-008 (0500); US-62.3, US-62.4.
 */
import { Prisma } from '@prisma/client';
import {
  resolvePolicyForSubject,
  type PolicyResolution,
  type PolicyVersionFacts,
  type SubjectRelationshipFacts,
} from '../organization/organization-institution-policy-resolver.helper';

// ------------------------------- FR-005 policy follows the subject (0497)

export type SubjectPolicyRefusal =
  'no_current_relationship' | 'no_effective_policy' | 'age_unknown';

export interface SubjectPolicyVerdict {
  readonly allowed: boolean;
  readonly refusal: SubjectPolicyRefusal | null;
  readonly resolution: PolicyResolution;
}

/**
 * Resolves guardian, age and attendance policy from the subject's CURRENT
 * relationship and the policy version effective at `at`. The signature has no
 * institution-type input: a taxonomy stereotype cannot enter the decision.
 */
export function evaluateSubjectPolicy(
  versions: readonly PolicyVersionFacts[],
  subject: SubjectRelationshipFacts,
  at: Date,
): SubjectPolicyVerdict {
  const resolution = resolvePolicyForSubject(versions, subject, at);
  if (!resolution.resolved) {
    return { allowed: false, refusal: resolution.reason, resolution };
  }
  return { allowed: true, refusal: null, resolution };
}

export type GuardianAccessRefusal =
  SubjectPolicyRefusal | 'guardian_access_denied';

export interface GuardianAccessVerdict {
  readonly allowed: boolean;
  readonly refusal: GuardianAccessRefusal | null;
}

/** Guardian access only when current policy and a current grant allow it. */
export function evaluateGuardianAccess(
  versions: readonly PolicyVersionFacts[],
  subject: SubjectRelationshipFacts,
  at: Date,
): GuardianAccessVerdict {
  const verdict = evaluateSubjectPolicy(versions, subject, at);
  if (!verdict.resolution.resolved) {
    return { allowed: false, refusal: verdict.refusal };
  }
  if (verdict.resolution.guardian_access !== 'allowed') {
    return { allowed: false, refusal: 'guardian_access_denied' };
  }
  return { allowed: true, refusal: null };
}

// ------------------------ FR-006 accreditor-versioned vocabulary (0498)

export interface AccreditorVocabularyFacts {
  readonly accreditorId: string;
  readonly versionId: string;
  readonly competencies: ReadonlyArray<{
    readonly code: string;
    readonly status: 'active' | 'retired';
  }>;
  /** The exact result terms of THIS version; there is no universal list. */
  readonly resultTerms: readonly string[];
}

export interface CompetencyResultRequest {
  /** The exact vocabulary version selected for this assessment. */
  readonly vocabulary: AccreditorVocabularyFacts | null;
  /** For an existing assessment: the version it was recorded under. */
  readonly recordedUnder?: {
    readonly accreditorId: string;
    readonly versionId: string;
  } | null;
  readonly isNewAssessment: boolean;
  readonly competencyCode: string;
  readonly evidenceTerm: string | null | undefined;
}

export type CompetencyResultRefusal =
  | 'vocabulary_not_selected'
  | 'vocabulary_version_mismatch'
  | 'competency_not_in_version'
  | 'competency_retired'
  | 'evidence_missing'
  | 'term_not_in_vocabulary';

export interface CompetencyResultVerdict {
  readonly allowed: boolean;
  readonly refusal: CompetencyResultRefusal | null;
  /** Null unless allowed: missing evidence never becomes a pass label. */
  readonly resultTerm: string | null;
  readonly accreditorId: string | null;
  readonly vocabularyVersionId: string | null;
}

export function evaluateCompetencyResult(
  request: CompetencyResultRequest,
): CompetencyResultVerdict {
  const vocabulary = request.vocabulary;
  const deny = (refusal: CompetencyResultRefusal): CompetencyResultVerdict => ({
    allowed: false,
    refusal,
    resultTerm: null,
    accreditorId: vocabulary?.accreditorId ?? null,
    vocabularyVersionId: vocabulary?.versionId ?? null,
  });
  if (!vocabulary) return deny('vocabulary_not_selected');
  const recorded = request.recordedUnder;
  if (
    recorded &&
    (recorded.accreditorId !== vocabulary.accreditorId ||
      recorded.versionId !== vocabulary.versionId)
  ) {
    return deny('vocabulary_version_mismatch');
  }
  const competency = vocabulary.competencies.find(
    (c) => c.code === request.competencyCode,
  );
  if (!competency) return deny('competency_not_in_version');
  if (request.isNewAssessment && competency.status !== 'active') {
    return deny('competency_retired');
  }
  const term = request.evidenceTerm;
  if (term === null || term === undefined || term.trim() === '') {
    return deny('evidence_missing');
  }
  if (!vocabulary.resultTerms.includes(term)) {
    return deny('term_not_in_vocabulary');
  }
  return {
    allowed: true,
    refusal: null,
    resultTerm: term,
    accreditorId: vocabulary.accreditorId,
    vocabularyVersionId: vocabulary.versionId,
  };
}

// -------------------- FR-007 certification bound to the authority (0499)

export type ComponentResult = 'satisfied' | 'not_satisfied' | 'missing';

export interface CertificationCompositionFacts {
  readonly operator: 'all_of' | 'any_of';
  readonly components: ReadonlyArray<{ readonly evidence: string }>;
  readonly awardTerm: string;
  readonly notAwardedTerm: string;
}

export interface CertificationRuleFacts {
  readonly id: string;
  readonly regulatorAuthorityVersionId: string;
  readonly accreditorVocabularyVersionId: string;
  /** Null when the selected version carries no composition: never defaulted. */
  readonly composition: CertificationCompositionFacts | null;
}

export interface CertificationBindingRequest {
  readonly rule: CertificationRuleFacts | null;
  readonly selectedRegulatorVersionId: string | null;
  readonly selectedVocabularyVersionId: string | null;
  /** Per-component result already judged against the bound vocabulary. */
  readonly componentResults: Readonly<
    Record<string, ComponentResult | undefined>
  >;
}

export type CertificationBindingRefusal =
  | 'certification_rule_not_selected'
  | 'regulator_not_selected'
  | 'regulator_mismatch'
  | 'vocabulary_mismatch'
  | 'composition_missing';

export interface CertificationBindingVerdict {
  readonly allowed: boolean;
  readonly refusal: CertificationBindingRefusal | null;
  readonly outcome: 'awarded' | 'not_awarded' | 'evidence_missing' | null;
  readonly resultTerm: string | null;
  readonly missingEvidence: readonly string[];
  readonly certificationRuleVersionId: string | null;
  readonly regulatorAuthorityVersionId: string | null;
}

/**
 * Decides only from the exact selected certification rule and its bound
 * regulator and vocabulary versions. The composition (for example "theory
 * and practical both satisfied") is data inside the rule version; there is
 * no code fallback for it.
 */
export function evaluateCertificationBinding(
  request: CertificationBindingRequest,
): CertificationBindingVerdict {
  const rule = request.rule;
  const deny = (
    refusal: CertificationBindingRefusal,
  ): CertificationBindingVerdict => ({
    allowed: false,
    refusal,
    outcome: null,
    resultTerm: null,
    missingEvidence: [],
    certificationRuleVersionId: rule?.id ?? null,
    regulatorAuthorityVersionId: null,
  });
  if (!rule) return deny('certification_rule_not_selected');
  if (!request.selectedRegulatorVersionId)
    return deny('regulator_not_selected');
  if (request.selectedRegulatorVersionId !== rule.regulatorAuthorityVersionId) {
    return deny('regulator_mismatch');
  }
  if (
    request.selectedVocabularyVersionId !== rule.accreditorVocabularyVersionId
  ) {
    return deny('vocabulary_mismatch');
  }
  const composition = rule.composition;
  if (!composition || composition.components.length === 0) {
    return deny('composition_missing');
  }
  const missing: string[] = [];
  const results: boolean[] = [];
  for (const component of composition.components) {
    const result = request.componentResults[component.evidence] ?? 'missing';
    if (result === 'missing') {
      missing.push(component.evidence);
      continue;
    }
    results.push(result === 'satisfied');
  }
  const base = {
    allowed: true,
    refusal: null,
    missingEvidence: missing,
    certificationRuleVersionId: rule.id,
    regulatorAuthorityVersionId: rule.regulatorAuthorityVersionId,
  };
  const anySatisfied = results.some(Boolean);
  if (composition.operator === 'any_of' && anySatisfied) {
    return { ...base, outcome: 'awarded', resultTerm: composition.awardTerm };
  }
  if (missing.length > 0) {
    return { ...base, outcome: 'evidence_missing', resultTerm: null };
  }
  const awarded =
    composition.operator === 'all_of' ? results.every(Boolean) : anySatisfied;
  return {
    ...base,
    outcome: awarded ? 'awarded' : 'not_awarded',
    resultTerm: awarded ? composition.awardTerm : composition.notAwardedTerm,
  };
}

// ---------------------- FR-008 versioned curriculum rule governs (0500)

export interface CurriculumGradeBand {
  readonly label: string;
  readonly minimum: string;
  readonly maximum: string;
  readonly passing: boolean;
}

export interface CurriculumRuleFacts {
  readonly id: string;
  readonly programmeId: string;
  readonly duration: { readonly value: string; readonly unit: string } | null;
  readonly grading: {
    readonly scaleName: string;
    readonly bands: readonly CurriculumGradeBand[];
  } | null;
}

export interface CurriculumGradeRequest {
  readonly selected: CurriculumRuleFacts | null;
  readonly programmeId: string;
  /** Decimal string; scores are never floats here. */
  readonly score: string;
}

export type CurriculumGradeRefusal =
  | 'curriculum_rule_not_selected'
  | 'rule_programme_mismatch'
  | 'rule_incomplete'
  | 'score_invalid'
  | 'score_outside_scale';

export interface CurriculumGradeVerdict {
  readonly allowed: boolean;
  readonly refusal: CurriculumGradeRefusal | null;
  readonly curriculumRuleVersionId: string | null;
  readonly scaleName: string | null;
  readonly label: string | null;
  readonly passing: boolean | null;
}

function decimalOrNull(value: string): Prisma.Decimal | null {
  try {
    const parsed = new Prisma.Decimal(value);
    return parsed.isFinite() ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Grades only on the selected programme rule's own scale. No rule, a rule of
 * another programme or an incomplete rule refuses; it is never replaced by an
 * example duration or grade scale.
 */
export function evaluateCurriculumGrade(
  request: CurriculumGradeRequest,
): CurriculumGradeVerdict {
  const selected = request.selected;
  const deny = (refusal: CurriculumGradeRefusal): CurriculumGradeVerdict => ({
    allowed: false,
    refusal,
    curriculumRuleVersionId: selected?.id ?? null,
    scaleName: null,
    label: null,
    passing: null,
  });
  if (!selected) return deny('curriculum_rule_not_selected');
  if (selected.programmeId !== request.programmeId) {
    return deny('rule_programme_mismatch');
  }
  if (
    !selected.duration ||
    !selected.grading ||
    selected.grading.bands.length === 0
  ) {
    return deny('rule_incomplete');
  }
  const score = decimalOrNull(request.score);
  if (!score) return deny('score_invalid');
  for (const band of selected.grading.bands) {
    const min = decimalOrNull(band.minimum);
    const max = decimalOrNull(band.maximum);
    if (!min || !max) return deny('rule_incomplete');
    if (score.greaterThanOrEqualTo(min) && score.lessThanOrEqualTo(max)) {
      return {
        allowed: true,
        refusal: null,
        curriculumRuleVersionId: selected.id,
        scaleName: selected.grading.scaleName,
        label: band.label,
        passing: band.passing,
      };
    }
  }
  return deny('score_outside_scale');
}
