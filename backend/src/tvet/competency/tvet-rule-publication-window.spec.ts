import { assertCompetencyPublicationCurrent } from './tvet-rule-publication.helper';
import { loadTvetRuleForUnit } from './tvet-competency-units.helper';
import { loadTvetCompetencyRule } from './tvet-competency-scope';
import {
  makeTvetPrisma,
  SCHOOL,
  tvetRuleDefinition,
} from './tvet-competency-prisma-mock.spec-helper';

describe('J160 effective adoption without retroactive reclassification', () => {
  const at = new Date('2026-12-22T00:00:00Z');
  it.each([null, [], 'old', {}])(
    'preserves pre-existing definitions without remapping stored rows',
    (definition) => {
      expect(() =>
        assertCompetencyPublicationCurrent(definition, at),
      ).not.toThrow();
    },
  );
  it.each([
    null,
    [],
    'bad',
    {},
    { effective_from: 'bad', effective_until: null },
    { effective_from: '2026-12-23', effective_until: null },
    { effective_from: '2026-12-21', effective_until: '2026-12-22' },
    { effective_from: '2026-12-21', effective_until: 'bad' },
  ])(
    'refuses an unknown, future or expired publication window',
    (publication) => {
      expect(() =>
        assertCompetencyPublicationCurrent({ publication }, at),
      ).toThrow(
        expect.objectContaining({
          response: expect.objectContaining({
            code: 'COMPETENCY.RULE.NOT_EFFECTIVE',
          }),
        }),
      );
    },
  );
  it.each([null, '2026-12-23'])(
    'allows explicit current windows',
    (effective_until) => {
      expect(() =>
        assertCompetencyPublicationCurrent(
          { publication: { effective_from: '2026-12-22', effective_until } },
          at,
        ),
      ).not.toThrow();
    },
  );
  it('refuses new unit adoption but permits historical derivation under the expired pinned version', async () => {
    const p = makeTvetPrisma();
    p.competency_rule_versions.findFirst.mockResolvedValue({
      id: 'r1',
      version_no: 1,
      organization_id: SCHOOL.organizationId,
      definition: tvetRuleDefinition({
        publication: {
          effective_from: '2000-01-01',
          effective_until: '2001-01-01',
        },
      }),
    });
    await expect(loadTvetRuleForUnit(p, SCHOOL, 'r1')).rejects.toThrow();
    await expect(
      loadTvetCompetencyRule(p, SCHOOL, 'r1'),
    ).resolves.toMatchObject({ id: 'r1', version: 1 });
  });
});
