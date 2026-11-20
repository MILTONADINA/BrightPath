import { deriveTvetCompetency } from './tvet-competency-derivation';
import { assertTvetCompetencyRuleValid } from './tvet-competency-rule';
import { parseTvetCompetencyRule } from './tvet-competency-rule-parse';
import {
  tvetOutcomeFixture as o,
  tvetRuleFixture,
} from './tvet-competency-fixtures.spec-helper';

const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return (e as { code?: string }).code;
  }
  return 'none';
};

describe('FR-005 the effective rule version defines components, forms, accommodations, authority, composition', () => {
  const practicalOnly = tvetRuleFixture({
    id: 'rule-p',
    components: [
      { key: 'practical', evidenceForms: ['practical', 'simulation'] },
    ],
    composition: { kind: 'all', components: ['practical'] },
    accommodations: [],
  });
  it('BP-BLUEPRINT-0612-001 FR-005 a practical-only rule is assessable', () => {
    const d = deriveTvetCompetency(practicalOnly, [
      o('practical', 'C', { ruleVersionId: 'rule-p' }),
    ]);
    expect(d).toMatchObject({
      state: 'assessed',
      result: 'C',
      ruleVersionId: 'rule-p',
    });
  });
  it('BP-BLUEPRINT-0612-001 FR-005 a theory result on a practical-only rule is rejected, not stored', () => {
    expect(
      code(() =>
        deriveTvetCompetency(practicalOnly, [
          o('theory', 'C', { ruleVersionId: 'rule-p' }),
        ]),
      ),
    ).toBe('COMPETENCY.COMPONENT_NOT_IN_RULE');
  });
  it('BP-BLUEPRINT-0612-001 FR-005 an at-least-n composition differs from the example AND', () => {
    const r = tvetRuleFixture({
      components: [
        { key: 'theory', evidenceForms: ['written'] },
        { key: 'practical', evidenceForms: ['practical'] },
        { key: 'project', evidenceForms: ['portfolio'] },
      ],
      composition: {
        kind: 'at_least',
        n: 2,
        components: ['theory', 'practical', 'project'],
      },
      accommodations: [],
    });
    const d = deriveTvetCompetency(r, [
      o('theory', 'NYC'),
      o('practical', 'C'),
      o('project', 'C'),
    ]);
    expect(d.resultClass).toBe('competent');
  });
  it('BP-BLUEPRINT-0612-001 FR-005 a stored definition must state every element; nothing is defaulted', () => {
    const { id: _id, version: _v, ...definition } = tvetRuleFixture();
    void _id;
    void _v;
    expect(
      parseTvetCompetencyRule('rule-1', 1, definition).composition,
    ).toEqual(definition.composition);
    const { composition: _c, ...noComposition } = definition;
    void _c;
    expect(
      code(() => parseTvetCompetencyRule('rule-1', 1, noComposition)),
    ).toBe('COMPETENCY.RULE_INVALID');
    expect(
      code(() =>
        parseTvetCompetencyRule('rule-1', 1, {
          ...definition,
          assessorAuthority: {},
        }),
      ),
    ).toBe('COMPETENCY.RULE_INVALID');
  });
  it('BP-BLUEPRINT-0612-001 FR-005 an empty vocabulary or a composition over unknown components is refused', () => {
    expect(
      code(() =>
        assertTvetCompetencyRuleValid(
          tvetRuleFixture({
            vocabulary: { competent: [], notYetCompetent: ['N'] },
          }),
        ),
      ),
    ).toBe('COMPETENCY.RULE_INVALID');
    expect(
      code(() =>
        assertTvetCompetencyRuleValid(
          tvetRuleFixture({
            composition: { kind: 'all', components: ['oral'] },
          }),
        ),
      ),
    ).toBe('COMPETENCY.RULE_INVALID');
  });
});
