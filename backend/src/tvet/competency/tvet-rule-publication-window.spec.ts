import { assertCompetencyPublicationCurrent } from './tvet-rule-publication.helper';
import { loadTvetRuleForUnit } from './tvet-competency-units.helper';
import { loadTvetAwardRule } from './tvet-competency-awards.helper';
import { loadTvetCompetencyRule } from './tvet-competency-scope';
import {
  makeTvetPrisma,
  SCHOOL,
  tvetRuleDefinition,
} from './tvet-competency-prisma-mock.spec-helper';

describe('J160 effective adoption without retroactive reclassification', () => {
  const at = new Date('2026-12-22T00:00:00Z');
  const window = (from: string | null, until: string | null) => ({
    effective_from: from === null ? null : new Date(from),
    effective_until: until === null ? null : new Date(until),
  });
  it('preserves a version that no governed publication wrote', () => {
    expect(() =>
      assertCompetencyPublicationCurrent(window(null, null), at),
    ).not.toThrow();
  });
  it.each([
    ['2026-12-23', null],
    ['2026-12-21', '2026-12-22'],
  ])('refuses a future or expired publication window %s %s', (from, until) => {
    expect(() =>
      assertCompetencyPublicationCurrent(window(from, until), at),
    ).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({
          code: 'COMPETENCY.RULE.NOT_EFFECTIVE',
        }),
      }),
    );
  });
  it.each([null, '2026-12-23'])('allows explicit current windows', (until) => {
    expect(() =>
      assertCompetencyPublicationCurrent(window('2026-12-22', until), at),
    ).not.toThrow();
  });
  it('BP-BLUEPRINT-0612-001 FR-019: outside its window a version serves no new unit or award, and recorded evidence still reads it', async () => {
    const p = makeTvetPrisma();
    const stored = (effective_from: string) => ({
      id: 'r1',
      version_no: 1,
      organization_id: SCHOOL.organizationId,
      definition: tvetRuleDefinition(),
      ...window(effective_from, '2001-01-01'),
    });
    const refused = { response: { code: 'COMPETENCY.RULE.NOT_EFFECTIVE' } };
    for (const from of ['2000-01-01']) {
      p.competency_rule_versions.findFirst.mockResolvedValue(stored(from));
      await expect(loadTvetRuleForUnit(p, SCHOOL, 'r1')).rejects.toMatchObject(
        refused,
      );
      await expect(
        loadTvetAwardRule(p, SCHOOL, 'programme-1'),
      ).rejects.toMatchObject(refused);
      await expect(
        loadTvetCompetencyRule(p, SCHOOL, 'r1'),
      ).resolves.toMatchObject({ id: 'r1', version: 1 });
    }
    // One lookup per call: a refusal never goes on to select another version.
    expect(p.competency_rule_versions.findFirst).toHaveBeenCalledTimes(3);
  });
  it('refuses new unit adoption but permits historical derivation under the expired pinned version', async () => {
    const p = makeTvetPrisma();
    p.competency_rule_versions.findFirst.mockResolvedValue({
      id: 'r1',
      version_no: 1,
      organization_id: SCHOOL.organizationId,
      definition: tvetRuleDefinition(),
      ...window('2000-01-01', '2001-01-01'),
    });
    await expect(loadTvetRuleForUnit(p, SCHOOL, 'r1')).rejects.toThrow();
    await expect(
      loadTvetCompetencyRule(p, SCHOOL, 'r1'),
    ).resolves.toMatchObject({ id: 'r1', version: 1 });
  });
});
