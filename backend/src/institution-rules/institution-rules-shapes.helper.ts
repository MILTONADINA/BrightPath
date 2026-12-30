import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Feature 62 FR-006/007/008: the closed data shapes of an accreditor
 * vocabulary, a theory/practical composition rule and a curriculum rule.
 * These are DATA supplied by the selected authority version. This file holds
 * no regulator, no threshold, no duration, no credit total and no grade
 * scale: there is nothing here to fall back to (SC-004).
 */

export const COMPETENCY_STATUSES = ['active', 'retired'] as const;
export const COMPOSITION_EVIDENCE = ['theory', 'practical'] as const;
export const COMPOSITION_OPERATORS = ['all_of', 'any_of'] as const;
export const DURATION_UNITS = [
  'weeks',
  'months',
  'years',
  'terms',
  'semesters',
] as const;

export type CompositionEvidence = (typeof COMPOSITION_EVIDENCE)[number];

export interface VocabularyCompetency {
  code: string;
  title: string;
  status: (typeof COMPETENCY_STATUSES)[number];
}

export interface VocabularyResultTerm {
  term: string;
  label: string;
}

export interface CompositionComponent {
  evidence: CompositionEvidence;
  satisfying_terms?: string[];
  minimum_score?: string;
  maximum_score?: string;
}

export interface CompositionRule {
  operator: (typeof COMPOSITION_OPERATORS)[number];
  components: CompositionComponent[];
  award_term: string;
  not_awarded_term: string;
}

export interface GradeBand {
  label: string;
  minimum: string;
  maximum: string;
  passing: boolean;
}

export interface CurriculumRule {
  duration: { value: string; unit: (typeof DURATION_UNITS)[number] };
  credit: { system: string; total_required: string; unit_label: string };
  grading: { scale_name: string; bands: GradeBand[] };
  practical: { required: boolean; minimum_hours: number | null };
  attachment: { required: boolean; minimum_weeks: number | null };
}

export const CURRICULUM_ELEMENTS = [
  'duration',
  'credit',
  'grading',
  'practical',
  'attachment',
] as const;

export function ruleInvalid(
  message: string,
  details?: Record<string, unknown>,
): never {
  throw new DomainException(
    ErrorCode.INSTITUTION_RULE_INVALID,
    message,
    details,
  );
}

/** Exact decimal from a string; a malformed number is invalid, never 0. */
export function decimalOf(value: unknown, field: string): Prisma.Decimal {
  if (typeof value !== 'string' || !/^-?\d+(\.\d+)?$/.test(value.trim())) {
    ruleInvalid(`${field} must be a decimal string`, { field });
  }
  return new Prisma.Decimal(value.trim());
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

function assertUnique(values: string[], field: string): void {
  if (new Set(values).size !== values.length) {
    ruleInvalid(`${field} must be unique within the version`, { field });
  }
}

/** FR-006: a vocabulary names its own competencies and result terms. */
export function assertVocabulary(
  competencies: VocabularyCompetency[],
  resultTerms: VocabularyResultTerm[],
): void {
  if (competencies.length === 0 || resultTerms.length === 0) {
    ruleInvalid('A vocabulary version needs competencies and result terms');
  }
  assertUnique(
    competencies.map((c) => c.code),
    'competencies.code',
  );
  assertUnique(
    resultTerms.map((t) => t.term),
    'result_terms.term',
  );
}

/** Reads a stored vocabulary JSON array back into its closed shape. */
export function storedCompetencies(json: unknown): VocabularyCompetency[] {
  if (!Array.isArray(json)) ruleInvalid('Stored vocabulary is malformed');
  return json.map((item) => {
    if (
      !isRecord(item) ||
      typeof item.code !== 'string' ||
      typeof item.title !== 'string' ||
      !(COMPETENCY_STATUSES as readonly unknown[]).includes(item.status)
    ) {
      ruleInvalid('Stored vocabulary is malformed');
    }
    return item as unknown as VocabularyCompetency;
  });
}

export function storedResultTerms(json: unknown): VocabularyResultTerm[] {
  if (!Array.isArray(json)) ruleInvalid('Stored vocabulary is malformed');
  return json.map((item) => {
    if (
      !isRecord(item) ||
      typeof item.term !== 'string' ||
      typeof item.label !== 'string'
    ) {
      ruleInvalid('Stored vocabulary is malformed');
    }
    return item as unknown as VocabularyResultTerm;
  });
}

function assertComponent(
  component: CompositionComponent,
  terms: Set<string>,
): void {
  const byTerm = component.satisfying_terms !== undefined;
  const byScore =
    component.minimum_score !== undefined ||
    component.maximum_score !== undefined;
  if (byTerm === byScore) {
    ruleInvalid(
      'Each component uses either satisfying_terms or a score range',
      {
        evidence: component.evidence,
      },
    );
  }
  if (byTerm) {
    const list = component.satisfying_terms;
    if (
      !Array.isArray(list) ||
      list.length === 0 ||
      list.some((term) => !terms.has(term))
    ) {
      ruleInvalid(
        'satisfying_terms must come from the bound vocabulary version',
        {
          evidence: component.evidence,
        },
      );
    }
    return;
  }
  const min = decimalOf(component.minimum_score, 'minimum_score');
  const max = decimalOf(component.maximum_score, 'maximum_score');
  if (min.greaterThan(max)) {
    ruleInvalid('minimum_score must not exceed maximum_score', {
      evidence: component.evidence,
    });
  }
}

/**
 * FR-007: a composition rule is complete data that references only the
 * result terms of the exact vocabulary version it is bound to.
 */
export function assertCompositionRule(
  rule: unknown,
  vocabularyTerms: VocabularyResultTerm[],
): CompositionRule {
  if (
    !isRecord(rule) ||
    !(COMPOSITION_OPERATORS as readonly unknown[]).includes(rule.operator) ||
    !Array.isArray(rule.components) ||
    rule.components.length === 0 ||
    typeof rule.award_term !== 'string' ||
    typeof rule.not_awarded_term !== 'string'
  ) {
    ruleInvalid('The composition rule is incomplete');
  }
  const typed = rule as unknown as CompositionRule;
  const terms = new Set(vocabularyTerms.map((t) => t.term));
  const evidence = typed.components.map((c) => c.evidence);
  if (
    evidence.some(
      (e) => !(COMPOSITION_EVIDENCE as readonly string[]).includes(e),
    )
  ) {
    ruleInvalid('Unknown composition evidence kind');
  }
  assertUnique(evidence, 'components.evidence');
  typed.components.forEach((component) => assertComponent(component, terms));
  if (!terms.has(typed.award_term) || !terms.has(typed.not_awarded_term)) {
    ruleInvalid('Award terms must come from the bound vocabulary version');
  }
  if (typed.award_term === typed.not_awarded_term) {
    ruleInvalid('award_term and not_awarded_term must differ');
  }
  return typed;
}
