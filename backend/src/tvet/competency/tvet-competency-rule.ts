import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

/** Boolean composition over component keys; data, never a hard-coded AND. */
export type TvetCompetencyComposition =
  | { kind: 'all'; components: string[] }
  | { kind: 'any'; components: string[] }
  | { kind: 'at_least'; n: number; components: string[] };

export interface TvetCompetencyComponentDef {
  key: string;
  /** Permitted evidence forms (written, oral, practical, ...). */
  evidenceForms: string[];
}

export interface TvetCompetencyAccommodationDef {
  key: string;
  /** The component this alternative stands in for. */
  componentKey: string;
  evidenceForm: string;
}

export interface TvetCompetencyAssessorAuthority {
  requireQualification: boolean;
  requireIndependence: boolean;
  requireSecondAssessor: boolean;
}

export interface TvetCompetencyAttemptPolicy {
  maxAttempts: number;
  /** Days after the first attempt within which attempts are allowed. */
  windowDays: number | null;
  /** Minimum whole days between attempt openings; null means no interval. */
  minIntervalDays: number | null;
  costRequired: boolean;
  safetyPreconditions: string[];
  appealRoute: string;
  remedialSupport: string | null;
}

export interface TvetCompetencyAwardRule {
  requiredUnitKeys: string[];
}

/** Accreditor/programme rule version: vocabulary, components, composition. */
export interface TvetCompetencyRuleVersion {
  id: string;
  version: number;
  vocabulary: { competent: string[]; notYetCompetent: string[] };
  components: TvetCompetencyComponentDef[];
  composition: TvetCompetencyComposition;
  accommodations: TvetCompetencyAccommodationDef[];
  assessorAuthority: TvetCompetencyAssessorAuthority;
  attemptPolicy: TvetCompetencyAttemptPolicy | null;
  awardRule: TvetCompetencyAwardRule | null;
}

function invalid(message: string): never {
  throw new DomainException(ErrorCode.COMPETENCY_RULE_INVALID, message);
}

/** Refuses an internally inconsistent rule version (no defaults invented). */
export function assertTvetCompetencyRuleValid(
  rule: TvetCompetencyRuleVersion,
): void {
  if (rule.vocabulary.competent.length === 0) invalid('vocabulary.competent');
  if (rule.vocabulary.notYetCompetent.length === 0) {
    invalid('vocabulary.notYetCompetent');
  }
  const overlap = rule.vocabulary.competent.filter((v) =>
    rule.vocabulary.notYetCompetent.includes(v),
  );
  if (overlap.length > 0) invalid('vocabulary values overlap');
  const keys = rule.components.map((c) => c.key);
  if (keys.length === 0 || new Set(keys).size !== keys.length) {
    invalid('components must be unique and non-empty');
  }
  const comp = rule.composition;
  if (comp.components.length === 0) invalid('composition is empty');
  for (const key of comp.components) {
    if (!keys.includes(key)) invalid(`composition names unknown ${key}`);
  }
  if (
    comp.kind === 'at_least' &&
    (!Number.isInteger(comp.n) || comp.n < 1 || comp.n > comp.components.length)
  ) {
    invalid('composition n out of range');
  }
  const ap = rule.attemptPolicy;
  if (
    ap &&
    ap.minIntervalDays !== null &&
    (!Number.isInteger(ap.minIntervalDays) || ap.minIntervalDays < 0)
  ) {
    invalid('attemptPolicy.minIntervalDays must be a non-negative integer');
  }
  for (const acc of rule.accommodations) {
    if (!keys.includes(acc.componentKey)) {
      invalid(`accommodation ${acc.key} names unknown component`);
    }
  }
}

export function tvetCompetencyComponentKeys(
  rule: TvetCompetencyRuleVersion,
): string[] {
  return rule.composition.components;
}
