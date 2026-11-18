import type { TvetCompetencyRuleVersion } from './tvet-competency-rule';
import type { TvetComponentOutcome } from './tvet-competency-derivation';

export function tvetRuleFixture(
  over: Partial<TvetCompetencyRuleVersion> = {},
): TvetCompetencyRuleVersion {
  return {
    id: 'rule-1',
    version: 1,
    vocabulary: { competent: ['C'], notYetCompetent: ['NYC'] },
    components: [
      { key: 'theory', evidenceForms: ['written', 'oral'] },
      { key: 'practical', evidenceForms: ['practical'] },
    ],
    composition: { kind: 'all', components: ['theory', 'practical'] },
    accommodations: [
      { key: 'oral-alt', componentKey: 'theory', evidenceForm: 'oral' },
    ],
    assessorAuthority: {
      requireQualification: true,
      requireIndependence: true,
      requireSecondAssessor: false,
    },
    attemptPolicy: {
      maxAttempts: 3,
      windowDays: 90,
      minIntervalDays: null,
      costRequired: false,
      safetyPreconditions: [],
      appealRoute: 'appeals-office',
      remedialSupport: 'tutor',
    },
    awardRule: { requiredUnitKeys: ['u1', 'u2'] },
    ...over,
  };
}

export function tvetOutcomeFixture(
  componentKey: string,
  value: string,
  over: Partial<TvetComponentOutcome> = {},
): TvetComponentOutcome {
  return {
    id: `${componentKey}-${value}-${over.assessorId ?? 'a1'}`,
    componentKey,
    value,
    assessorId: 'a1',
    ruleVersionId: 'rule-1',
    invalidated: false,
    ...over,
  };
}
