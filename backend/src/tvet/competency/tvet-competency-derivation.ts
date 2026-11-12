import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type {
  TvetCompetencyComposition,
  TvetCompetencyRuleVersion,
} from './tvet-competency-rule';
import type {
  TvetCompetencyClass,
  TvetCompetencyState,
} from './tvet-competency-states';

/** Immutable component outcome as recorded; value is in rule vocabulary. */
export interface TvetComponentOutcome {
  id: string;
  componentKey: string;
  value: string;
  assessorId: string;
  ruleVersionId: string;
  invalidated: boolean;
}

/** Evidence the caller knows is expected but not yet usable. */
export type TvetAwaitedEvidence = Record<string, 'pending' | 'missing'>;

export interface TvetCompetencyDerivation {
  state: TvetCompetencyState;
  /** Vocabulary value; only set when state is assessed. */
  result: string | null;
  resultClass: TvetCompetencyClass | null;
  ruleVersionId: string;
  componentOutcomeIds: string[];
}

export function classifyTvetOutcomeValue(
  rule: TvetCompetencyRuleVersion,
  value: string,
): TvetCompetencyClass {
  if (rule.vocabulary.competent.includes(value)) return 'competent';
  if (rule.vocabulary.notYetCompetent.includes(value)) return 'notYetCompetent';
  throw new DomainException(
    ErrorCode.COMPETENCY_RULE_INVALID,
    'Outcome value is not in the rule vocabulary',
  );
}

function compose(
  composition: TvetCompetencyComposition,
  passes: number,
): boolean {
  const total = composition.components.length;
  if (composition.kind === 'all') return passes === total;
  if (composition.kind === 'any') return passes >= 1;
  return passes >= composition.n;
}

/**
 * Server-side derivation (FR-008): pure over immutable outcomes and the rule
 * version the outcomes were recorded under. Never runs on conflicted data and
 * never produces a failure value for missing/pending/unassessed evidence.
 */
export function deriveTvetCompetency(
  rule: TvetCompetencyRuleVersion,
  outcomes: TvetComponentOutcome[],
  awaited: TvetAwaitedEvidence = {},
): TvetCompetencyDerivation {
  const keys = rule.composition.components;
  for (const o of outcomes) {
    if (!keys.includes(o.componentKey)) {
      throw new DomainException(
        ErrorCode.COMPETENCY_COMPONENT_NOT_IN_RULE,
        'Component is not part of the effective rule',
      );
    }
    if (o.ruleVersionId !== rule.id) {
      throw new DomainException(
        ErrorCode.COMPETENCY_UNIT_VERSION_CONFLICT,
        'Outcome was recorded under a different rule version',
      );
    }
  }
  const base = { ruleVersionId: rule.id } as const;
  const ids = outcomes.map((o) => o.id);
  const done = (state: TvetCompetencyState): TvetCompetencyDerivation => ({
    ...base,
    state,
    result: null,
    resultClass: null,
    componentOutcomeIds: ids,
  });
  if (outcomes.length === 0 && Object.keys(awaited).length === 0) {
    return done('unassessed');
  }
  const valid = outcomes.filter((o) => !o.invalidated);
  const classes = new Map<string, Set<TvetCompetencyClass>>();
  for (const o of valid) {
    const set = classes.get(o.componentKey) ?? new Set<TvetCompetencyClass>();
    set.add(classifyTvetOutcomeValue(rule, o.value));
    classes.set(o.componentKey, set);
  }
  if ([...classes.values()].some((s) => s.size > 1)) return done('conflicted');
  // A key the caller still awaits (e.g. a required second assessor) stays
  // unresolved even when one opinion exists.
  const unresolved = keys.filter(
    (k) => !classes.has(k) || awaited[k] !== undefined,
  );
  if (unresolved.length > 0) {
    const hadInvalid = outcomes.some(
      (o) =>
        o.invalidated &&
        unresolved.includes(o.componentKey) &&
        !classes.has(o.componentKey),
    );
    if (hadInvalid) return done('invalidated');
    if (unresolved.some((k) => awaited[k] === 'missing')) {
      return done('missing');
    }
    return done('pending');
  }
  const passes = keys.filter((k) => classes.get(k)?.has('competent')).length;
  const resultClass: TvetCompetencyClass = compose(rule.composition, passes)
    ? 'competent'
    : 'notYetCompetent';
  const values = rule.vocabulary[resultClass];
  return {
    ...base,
    state: 'assessed',
    result: values[0],
    resultClass,
    componentOutcomeIds: valid.map((o) => o.id),
  };
}
