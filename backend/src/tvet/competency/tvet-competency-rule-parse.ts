import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  assertTvetCompetencyRuleValid,
  type TvetCompetencyComposition,
  type TvetCompetencyRuleVersion,
} from './tvet-competency-rule';

type Json = Record<string, unknown>;

function bad(path: string): never {
  throw new DomainException(
    ErrorCode.COMPETENCY_RULE_INVALID,
    `Rule definition is invalid at ${path}`,
  );
}
const obj = (v: unknown, p: string): Json =>
  v !== null && typeof v === 'object' && !Array.isArray(v)
    ? (v as Json)
    : bad(p);
const strs = (v: unknown, p: string): string[] =>
  Array.isArray(v) && v.every((s) => typeof s === 'string')
    ? (v as string[])
    : bad(p);
const bool = (v: unknown, p: string): boolean =>
  typeof v === 'boolean' ? v : bad(p);
const str = (v: unknown, p: string): string =>
  typeof v === 'string' && v !== '' ? v : bad(p);
const int = (v: unknown, p: string): number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : bad(p);

/**
 * Reads a stored rule definition (jsonb) into a typed rule version. Every
 * field is required and explicit; nothing is defaulted from an example.
 */
export function parseTvetCompetencyRule(
  id: string,
  version: number,
  definition: unknown,
): TvetCompetencyRuleVersion {
  const d = obj(definition, 'definition');
  const voc = obj(d.vocabulary, 'vocabulary');
  const comp = obj(d.composition, 'composition');
  const kind = comp.kind;
  if (kind !== 'all' && kind !== 'any' && kind !== 'at_least')
    bad('composition.kind');
  const members = strs(comp.components, 'composition.components');
  const composition: TvetCompetencyComposition =
    kind === 'at_least'
      ? {
          kind: 'at_least',
          n: int(comp.n, 'composition.n'),
          components: members,
        }
      : { kind: kind === 'all' ? 'all' : 'any', components: members };
  const auth = obj(d.assessorAuthority, 'assessorAuthority');
  const ap =
    d.attemptPolicy === null ? null : obj(d.attemptPolicy, 'attemptPolicy');
  const award = d.awardRule === null ? null : obj(d.awardRule, 'awardRule');
  if (!Array.isArray(d.components) || !Array.isArray(d.accommodations))
    bad('components');
  const rule: TvetCompetencyRuleVersion = {
    id,
    version,
    vocabulary: {
      competent: strs(voc.competent, 'vocabulary.competent'),
      notYetCompetent: strs(voc.notYetCompetent, 'vocabulary.notYetCompetent'),
    },
    components: (d.components as unknown[]).map((c, i) => {
      const o = obj(c, `components[${i}]`);
      return {
        key: str(o.key, `components[${i}].key`),
        evidenceForms: strs(o.evidenceForms, `components[${i}].evidenceForms`),
      };
    }),
    composition,
    accommodations: (d.accommodations as unknown[]).map((a, i) => {
      const o = obj(a, `accommodations[${i}]`);
      return {
        key: str(o.key, `accommodations[${i}].key`),
        componentKey: str(o.componentKey, `accommodations[${i}].componentKey`),
        evidenceForm: str(o.evidenceForm, `accommodations[${i}].evidenceForm`),
      };
    }),
    assessorAuthority: {
      requireQualification: bool(
        auth.requireQualification,
        'assessorAuthority.requireQualification',
      ),
      requireIndependence: bool(
        auth.requireIndependence,
        'assessorAuthority.requireIndependence',
      ),
      requireSecondAssessor: bool(
        auth.requireSecondAssessor,
        'assessorAuthority.requireSecondAssessor',
      ),
    },
    attemptPolicy: ap && {
      maxAttempts: int(ap.maxAttempts, 'attemptPolicy.maxAttempts'),
      windowDays:
        ap.windowDays === null
          ? null
          : int(ap.windowDays, 'attemptPolicy.windowDays'),
      // Absent or null means the rule sets no interval; never a default.
      minIntervalDays:
        ap.minIntervalDays === undefined || ap.minIntervalDays === null
          ? null
          : int(ap.minIntervalDays, 'attemptPolicy.minIntervalDays'),
      costRequired: bool(ap.costRequired, 'attemptPolicy.costRequired'),
      safetyPreconditions: strs(
        ap.safetyPreconditions,
        'attemptPolicy.safetyPreconditions',
      ),
      appealRoute: str(ap.appealRoute, 'attemptPolicy.appealRoute'),
      remedialSupport:
        ap.remedialSupport === null
          ? null
          : str(ap.remedialSupport, 'attemptPolicy.remedialSupport'),
    },
    awardRule: award && {
      requiredUnitKeys: strs(
        award.requiredUnitKeys,
        'awardRule.requiredUnitKeys',
      ),
    },
  };
  if (rule.attemptPolicy && rule.attemptPolicy.maxAttempts < 1)
    bad('attemptPolicy.maxAttempts');
  assertTvetCompetencyRuleValid(rule);
  return rule;
}
