import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  CompositionComponent,
  CompositionRule,
  CurriculumRule,
  decimalOf,
  ruleInvalid,
  VocabularyCompetency,
  VocabularyResultTerm,
} from './institution-rules-shapes.helper';

/**
 * Feature 62 FR-006/007/008 decision helper. A result is evaluated ONLY from
 * the selected, exact authority and rule versions handed in. With no selected
 * version, or a version bound to a different authority, it refuses
 * (422 INSTITUTION.AUTHORITY.REQUIRED). It never substitutes a regulator, a
 * threshold, a composition, a duration or a grade scale, and missing evidence
 * yields `evidence_missing` with NO result term, never a pass label.
 *
 * This replaces the hard-coded "competent when theory and practical are both
 * competent" rule: that rule is expressible only as the data
 * { operator: 'all_of', components: [theory, practical], ... } inside a
 * certification rule version supplied by the selected authority.
 */

export interface SelectedVocabulary {
  id: string;
  competencies: VocabularyCompetency[];
  result_terms: VocabularyResultTerm[];
}

export interface SelectedCertificationRule {
  id: string;
  regulator_authority_version_id: string;
  accreditor_vocabulary_version_id: string;
  composition: CompositionRule;
}

export interface ComponentEvidence {
  term?: string | null;
  score?: string | null;
}

export type CertificationEvidence = Partial<
  Record<CompositionComponent['evidence'], ComponentEvidence | null>
>;

export interface CertificationDecision {
  outcome: 'awarded' | 'not_awarded' | 'evidence_missing';
  result_term: string | null;
  missing_evidence: string[];
  certification_rule_version_id: string;
  accreditor_vocabulary_version_id: string;
  regulator_authority_version_id: string;
}

export function authorityRequired(message: string): never {
  throw new DomainException(ErrorCode.INSTITUTION_AUTHORITY_REQUIRED, message);
}

/** A NEW assessment may use only an active competency of the latest version. */
export function assertCompetencyUsableForNewAssessment(
  latest: SelectedVocabulary | null | undefined,
  competencyCode: string,
): VocabularyCompetency {
  if (!latest)
    authorityRequired('No accreditor vocabulary version is selected');
  const found = latest.competencies.find((c) => c.code === competencyCode);
  if (!found || found.status !== 'active') {
    throw new DomainException(
      ErrorCode.INSTITUTION_COMPETENCY_RETIRED,
      'The competency is retired or absent in the current vocabulary version',
      { vocabulary_version_id: latest.id },
    );
  }
  return found;
}

/** An EXISTING assessment keeps the exact vocabulary version it was recorded under. */
export function competencyInRecordedVersion(
  recorded: SelectedVocabulary,
  competencyCode: string,
): VocabularyCompetency | null {
  return recorded.competencies.find((c) => c.code === competencyCode) ?? null;
}

const absent = (evidence: ComponentEvidence | null | undefined): boolean =>
  !evidence ||
  ((evidence.term === undefined ||
    evidence.term === null ||
    evidence.term === '') &&
    (evidence.score === undefined ||
      evidence.score === null ||
      evidence.score === ''));

function componentSatisfied(
  component: CompositionComponent,
  evidence: ComponentEvidence,
  terms: Set<string>,
): boolean {
  if (component.satisfying_terms) {
    if (typeof evidence.term !== 'string' || !terms.has(evidence.term)) {
      ruleInvalid('Evidence term is not in the selected vocabulary version', {
        evidence: component.evidence,
      });
    }
    return component.satisfying_terms.includes(evidence.term);
  }
  const score = decimalOf(evidence.score, `${component.evidence}.score`);
  const min = decimalOf(component.minimum_score, 'minimum_score');
  const max = decimalOf(component.maximum_score, 'maximum_score');
  if (score.isNegative() || score.greaterThan(max)) {
    ruleInvalid('Evidence score is outside the rule range', {
      evidence: component.evidence,
    });
  }
  return score.greaterThanOrEqualTo(min);
}

/** FR-007: decide only from the exact selected rule, vocabulary and regulator. */
export function evaluateCertification(input: {
  rule: SelectedCertificationRule | null | undefined;
  vocabulary: SelectedVocabulary | null | undefined;
  regulatorAuthorityVersionId: string | null | undefined;
  evidence: CertificationEvidence;
}): CertificationDecision {
  const { rule, vocabulary, regulatorAuthorityVersionId } = input;
  if (!rule) authorityRequired('No certification rule version is selected');
  if (!vocabulary || vocabulary.id !== rule.accreditor_vocabulary_version_id) {
    authorityRequired('The vocabulary version is not the one the rule binds');
  }
  if (
    !regulatorAuthorityVersionId ||
    regulatorAuthorityVersionId !== rule.regulator_authority_version_id
  ) {
    authorityRequired(
      'The regulator authority version is not the one the rule binds',
    );
  }
  const terms = new Set(vocabulary.result_terms.map((t) => t.term));
  const missing: string[] = [];
  const results: boolean[] = [];
  for (const component of rule.composition.components) {
    const evidence = input.evidence[component.evidence];
    if (absent(evidence)) {
      missing.push(component.evidence);
      continue;
    }
    results.push(
      componentSatisfied(component, evidence as ComponentEvidence, terms),
    );
  }
  const base = {
    certification_rule_version_id: rule.id,
    accreditor_vocabulary_version_id: vocabulary.id,
    regulator_authority_version_id: rule.regulator_authority_version_id,
    missing_evidence: missing,
  };
  const anySatisfied = results.some(Boolean);
  if (rule.composition.operator === 'any_of' && anySatisfied) {
    return {
      ...base,
      outcome: 'awarded',
      result_term: rule.composition.award_term,
    };
  }
  if (missing.length > 0) {
    return { ...base, outcome: 'evidence_missing', result_term: null };
  }
  const awarded =
    rule.composition.operator === 'all_of'
      ? results.every(Boolean)
      : anySatisfied;
  return {
    ...base,
    outcome: awarded ? 'awarded' : 'not_awarded',
    result_term: awarded
      ? rule.composition.award_term
      : rule.composition.not_awarded_term,
  };
}

export interface CurriculumGrade {
  curriculum_rule_version_id: string;
  scale_name: string;
  label: string;
  passing: boolean;
}

/** FR-008: grade only on the selected curriculum rule's own scale. */
export function gradeFromCurriculumRule(
  selected: { id: string; rule: CurriculumRule } | null | undefined,
  score: string,
): CurriculumGrade {
  if (!selected) authorityRequired('No curriculum rule version is selected');
  const value = decimalOf(score, 'score');
  const band = selected.rule.grading.bands.find(
    (b) =>
      value.greaterThanOrEqualTo(decimalOf(b.minimum, 'minimum')) &&
      value.lessThanOrEqualTo(decimalOf(b.maximum, 'maximum')),
  );
  if (!band) ruleInvalid('The score is outside the selected grade scale');
  return {
    curriculum_rule_version_id: selected.id,
    scale_name: selected.rule.grading.scale_name,
    label: band.label,
    passing: band.passing,
  };
}
