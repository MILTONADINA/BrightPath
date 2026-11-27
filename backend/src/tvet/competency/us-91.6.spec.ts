jest.mock('../../common/capabilities/tvet-competency.capabilities', () => ({
  assertTvetCompetencyCapability: jest.fn(),
}));
jest.mock('./tvet-competency-scope', () => ({
  resolveTvetCompetencySchool: jest.fn(
    async (_p: unknown, tenantId: string, organizationId: string) => ({
      tenantId,
      organizationId,
    }),
  ),
  assertTvetCompetencyStudent: jest.fn(async () => undefined),
}));
jest.mock('./tvet-competency-projection.helper', () => ({
  loadTvetProgrammeProjection: jest.fn(),
}));

import { deriveTvetCompetency } from './tvet-competency-derivation';
import { loadTvetProgrammeProjection } from './tvet-competency-projection.helper';
import { TvetCompetencyProgressService } from './tvet-competency-progress.service';
import {
  tvetOutcomeFixture as o,
  tvetRuleFixture,
} from './tvet-competency-fixtures.spec-helper';

describe('US-91.6 progress with complete denominators and truthful states', () => {
  const prisma = {
    programs: { findFirst: jest.fn(async () => ({ id: 'p1' })) },
  };
  const service = new TvetCompetencyProgressService(prisma as never);
  const actor = {
    userId: 'u',
    roles: ['admin'],
    scope: { tenantWide: true, organizationIds: [] },
  };
  const query = { organization_id: 'org-1', program_id: 'p1' };
  const rule = tvetRuleFixture();

  it('BP-BLUEPRINT-0615-001 US-91.6: Scenario: the dashboard stays truthful with unassessed or invalidated evidence', async () => {
    (loadTvetProgrammeProjection as jest.Mock).mockResolvedValue({
      rows: [
        {
          unitKey: 'u1',
          unitVersionId: 'v1',
          derivation: deriveTvetCompetency(rule, [
            o('theory', 'C'),
            o('practical', 'C'),
          ]),
        },
        {
          unitKey: 'u2',
          unitVersionId: 'v2',
          derivation: deriveTvetCompetency(rule, []),
        },
        {
          unitKey: 'u3',
          unitVersionId: 'v3',
          derivation: deriveTvetCompetency(rule, [
            o('theory', 'C'),
            o('practical', 'C', { invalidated: true }),
          ]),
        },
      ],
      assessorIds: ['a1'],
    });
    const r = await service.progress('t1', 's1', query, actor);
    expect(r.denominator).toBe(3);
    expect(r.counts).toMatchObject({
      competent: 1,
      unassessed: 1,
      invalidated: 1,
      notYetCompetent: 0,
    });
    expect(r.ruleVersionIds).toEqual(['rule-1']);
    expect(r.percentage).toBe(33.3);
    expect(r.formula).toMatch(/denominator/);
    expect(r.units.map((u) => u.state)).toEqual([
      'assessed',
      'unassessed',
      'invalidated',
    ]);
    expect(prisma.programs.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'p1', tenant_id: 't1', organization_id: 'org-1' },
      }),
    );
  });
  it('BP-BLUEPRINT-0615-001 US-91.6: an empty programme reports no competencies defined, not 0% or 100%', async () => {
    (loadTvetProgrammeProjection as jest.Mock).mockResolvedValue({
      rows: [],
      assessorIds: [],
    });
    const r = await service.progress('t1', 's1', query, actor);
    expect(r).toMatchObject({
      denominator: 0,
      percentage: null,
      emptyReason: 'no_competencies_defined',
    });
  });
  it('BP-BLUEPRINT-0615-001 US-91.6: per-unit rows are paged at most 100', async () => {
    const rows = Array.from({ length: 150 }, (_, i) => ({
      unitKey: `u${i}`,
      unitVersionId: `v${i}`,
      derivation: deriveTvetCompetency(rule, []),
    }));
    (loadTvetProgrammeProjection as jest.Mock).mockResolvedValue({
      rows,
      assessorIds: [],
    });
    const r = await service.progress(
      't1',
      's1',
      { ...query, limit: 100 },
      actor,
    );
    expect(r.units).toHaveLength(100);
    expect(r.denominator).toBe(150);
  });
});
