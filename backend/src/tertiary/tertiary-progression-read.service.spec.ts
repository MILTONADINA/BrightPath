import { TertiaryProgressionReadService } from './tertiary-progression-read.service';
import {
  appealState,
  deferralReadView,
  deferralState,
  evidenceSummary,
  filterLineage,
  holdsTertiaryCapability,
  progressionReadView,
} from './tertiary-progression-read.helper';
import { tertiaryClock } from './tertiary-db.helper';
import type { TertiaryActor } from './tertiary-scope.helper';
import { ACTOR, SCHOOL, SIBLING_SCHOOL, TENANT } from './tertiary.spec-helper';

const D = (s: string) => new Date(s);
const SCOPE = { tenant_id: TENANT, organization_id: SCHOOL };
const NOW = D('2026-06-01T12:00:00Z');
const actions = { can: true } as never;

const actor: TertiaryActor = {
  tenantId: TENANT,
  actorId: ACTOR,
  scope: { tenantWide: false, organizationIds: [SCHOOL] },
};

function make() {
  const m = (): jest.Mock => jest.fn().mockResolvedValue([]);
  const prisma = {
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: SCHOOL }) },
    tertiary_progression_decisions: { findMany: m() },
    tertiary_policy_versions: { findMany: m() },
    tertiary_deferral_decisions: { findMany: m(), findFirst: jest.fn() },
  };
  return {
    prisma,
    service: new TertiaryProgressionReadService(prisma as never),
  };
}

const prog = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  learner_ref: 'L',
  kind: 'STANDING',
  outcome_code: 'IN_GOOD_STANDING',
  rule_version_id: 'rv1',
  calculation_version: 'calc',
  evidence: { calculated_value: '2.5', source_ref: 'S', extra: 'hidden' },
  support_start: D('2026-03-01T10:00:00Z'),
  support_end: null,
  notice_ref: 'N',
  appeal_until: D('2026-07-01T00:00:00Z'),
  version_no: 1,
  supersedes_id: null,
  created_at: D('2026-02-01T00:00:00Z'),
  ...over,
});

const def = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  learner_ref: 'L',
  kind: 'DEFERRAL',
  outcome: 'APPROVED',
  effective_from: D('2026-02-01T00:00:00Z'),
  effective_to: D('2026-08-01T00:00:00Z'),
  version_no: 1,
  supersedes_id: null,
  ...over,
});

describe('TertiaryProgressionReadService', () => {
  beforeEach(() => {
    jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW);
  });
  afterEach(() => jest.restoreAllMocks());

  it('refuses a school outside the actor scope', async () => {
    const { prisma, service } = make();
    await expect(
      service.listDecisions(
        actor,
        { organization_id: SIBLING_SCHOOL } as never,
        actions,
      ),
    ).rejects.toMatchObject({ message: 'School not found' });
    expect(
      prisma.tertiary_progression_decisions.findMany,
    ).not.toHaveBeenCalled();
  });

  describe('listDecisions', () => {
    it('is empty without successor or rule reads', async () => {
      const { prisma, service } = make();
      const page = await service.listDecisions(
        actor,
        {
          organization_id: SCHOOL,
          learner_ref: 'L',
          kind: 'STANDING',
        } as never,
        actions,
      );
      expect(page).toEqual({ data: [], next_cursor: null, actions });
      expect(prisma.tertiary_policy_versions.findMany).not.toHaveBeenCalled();
      expect(
        prisma.tertiary_progression_decisions.findMany.mock.calls[0][0].where,
      ).toEqual({ ...SCOPE, learner_ref: 'L', kind: 'STANDING' });
    });

    it('projects status, rule version, evidence allowlist and scoped lookups', async () => {
      const { prisma, service } = make();
      prisma.tertiary_progression_decisions.findMany
        .mockResolvedValueOnce([
          prog('d1'),
          prog('d2', { rule_version_id: 'unknown', supersedes_id: 'd1' }),
        ])
        .mockResolvedValueOnce([{ id: 'd2', supersedes_id: 'd1' }]);
      prisma.tertiary_policy_versions.findMany.mockResolvedValue([
        { id: 'rv1', version_no: 4 },
      ]);
      const page = await service.listDecisions(
        actor,
        { organization_id: SCHOOL } as never,
        actions,
      );
      expect(page.data[0]).toMatchObject({
        id: 'd1',
        status: 'SUPERSEDED',
        superseded_by_id: 'd2',
        rule_version_no: 4,
        support_start: '2026-03-01',
        support_end: null,
        appeal_state: 'WINDOW_OPEN',
        evidence_summary: {
          calculation_version: null,
          calculated_value: '2.5',
          source_ref: 'S',
        },
      });
      expect(page.data[1]).toMatchObject({
        status: 'CURRENT',
        rule_version_no: null,
      });
      expect(JSON.stringify(page.data[0])).not.toContain('hidden');
      expect(prisma.tertiary_policy_versions.findMany).toHaveBeenCalledWith({
        where: {
          ...SCOPE,
          id: { in: ['rv1', 'unknown'] },
          policy_kind: 'progression.standing',
        },
        select: { id: true, version_no: true },
        take: 2,
      });
      expect(
        prisma.tertiary_progression_decisions.findMany.mock.calls[1][0].where,
      ).toEqual({ ...SCOPE, supersedes_id: { in: ['d1', 'd2'] } });
    });

    it('filters by lineage status after projection', async () => {
      const { prisma, service } = make();
      prisma.tertiary_progression_decisions.findMany
        .mockResolvedValueOnce([prog('d1'), prog('d2')])
        .mockResolvedValueOnce([{ id: 'd2', supersedes_id: 'd1' }]);
      const page = await service.listDecisions(
        actor,
        { organization_id: SCHOOL, status: 'CURRENT' } as never,
        actions,
      );
      expect(page.data.map((d) => d.id)).toEqual(['d2']);
    });
  });

  describe('listDeferrals', () => {
    it('is empty without a successor read', async () => {
      const { prisma, service } = make();
      const page = await service.listDeferrals(
        actor,
        {
          organization_id: SCHOOL,
          learner_ref: 'L',
          kind: 'DEFERRAL',
        } as never,
        actions,
      );
      expect(page.data).toEqual([]);
      expect(prisma.tertiary_deferral_decisions.findMany).toHaveBeenCalledTimes(
        1,
      );
      expect(
        prisma.tertiary_deferral_decisions.findMany.mock.calls[0][0].where,
      ).toEqual({ ...SCOPE, learner_ref: 'L', kind: 'DEFERRAL' });
    });

    it('derives states from successors without exposing the reason', async () => {
      const { prisma, service } = make();
      prisma.tertiary_deferral_decisions.findMany
        .mockResolvedValueOnce([
          def('x1'),
          def('x2', {
            kind: 'REINSTATEMENT',
            supersedes_id: 'x1',
            effective_to: null,
          }),
          def('x3', { outcome: 'REFUSED' }),
          def('x4'),
        ])
        .mockResolvedValueOnce([
          { id: 'x2', kind: 'REINSTATEMENT', supersedes_id: 'x1' },
          { id: 'x5', kind: 'DEFERRAL', supersedes_id: null },
        ]);
      const page = await service.listDeferrals(
        actor,
        { organization_id: SCHOOL } as never,
        actions,
      );
      expect(page.data.map((d) => d.state)).toEqual([
        'REINSTATED',
        'REINSTATEMENT',
        'REFUSED',
        'DEFERRED',
      ]);
      expect(page.data[0].superseded_by_id).toBe('x2');
      expect(page.data[1].effective_to).toBeNull();
      expect(page.data[0].effective_from).toBe('2026-02-01');
      expect(page.data[3].superseded_by_id).toBeNull();
      expect(JSON.stringify(page)).not.toContain('reason');
      expect(
        prisma.tertiary_deferral_decisions.findMany.mock.calls[1][0],
      ).toMatchObject({
        where: { ...SCOPE, supersedes_id: { in: ['x1', 'x2', 'x3', 'x4'] } },
        take: 4,
      });
    });
  });

  describe('consequences', () => {
    it('not-found for a foreign deferral, scoped by id and school', async () => {
      const { prisma, service } = make();
      prisma.tertiary_deferral_decisions.findFirst.mockResolvedValue(null);
      await expect(
        service.consequences(actor, 'x1', { organization_id: SCHOOL } as never),
      ).rejects.toMatchObject({ message: 'Deferral not found' });
      expect(prisma.tertiary_deferral_decisions.findFirst).toHaveBeenCalledWith(
        {
          where: { id: 'x1', ...SCOPE },
          select: { id: true, consequences: true, revalidation: true },
        },
      );
    });

    it('returns objects, coercing non-objects to safe defaults', async () => {
      const { prisma, service } = make();
      prisma.tertiary_deferral_decisions.findFirst.mockResolvedValueOnce({
        id: 'x1',
        consequences: { academic: 'hold' },
        revalidation: { receipt: 'r' },
      });
      await expect(
        service.consequences(actor, 'x1', { organization_id: SCHOOL } as never),
      ).resolves.toEqual({
        deferral_id: 'x1',
        consequences: { academic: 'hold' },
        revalidation: { receipt: 'r' },
      });
      prisma.tertiary_deferral_decisions.findFirst.mockResolvedValueOnce({
        id: 'x1',
        consequences: ['bad'],
        revalidation: 'bad',
      });
      await expect(
        service.consequences(actor, 'x1', { organization_id: SCHOOL } as never),
      ).resolves.toEqual({
        deferral_id: 'x1',
        consequences: {},
        revalidation: null,
      });
      prisma.tertiary_deferral_decisions.findFirst.mockResolvedValueOnce({
        id: 'x1',
        consequences: null,
        revalidation: null,
      });
      await expect(
        service.consequences(actor, 'x1', { organization_id: SCHOOL } as never),
      ).resolves.toMatchObject({ consequences: {}, revalidation: null });
    });
  });
});

describe('progression read helpers', () => {
  it('evidenceSummary tolerates non-objects and blank strings', () => {
    const empty = {
      calculation_version: null,
      calculated_value: null,
      source_ref: null,
    };
    expect(evidenceSummary(null)).toEqual(empty);
    expect(evidenceSummary([1])).toEqual(empty);
    expect(evidenceSummary({ calculated_value: '  ', source_ref: 3 })).toEqual(
      empty,
    );
  });

  it('appealState closes at the boundary instant', () => {
    expect(appealState(NOW, NOW)).toBe('WINDOW_CLOSED');
    expect(appealState(D('2026-06-01T12:00:01Z'), NOW)).toBe('WINDOW_OPEN');
  });

  it('filterLineage returns all items when no lineage is asked', () => {
    const items = [{ status: 'CURRENT' }, { status: 'SUPERSEDED' }];
    expect(filterLineage(items, undefined)).toBe(items);
    expect(filterLineage(items, 'SUPERSEDED' as never)).toEqual([
      { status: 'SUPERSEDED' },
    ]);
  });

  it('deferralState ranks reinstatement over refusal over successor', () => {
    expect(
      deferralState(
        def('a', { kind: 'REINSTATEMENT' }) as never,
        'REINSTATEMENT',
      ),
    ).toBe('REINSTATEMENT');
    expect(
      deferralState(def('a', { outcome: 'REFUSED' }) as never, 'REINSTATEMENT'),
    ).toBe('REFUSED');
    expect(deferralState(def('a') as never, 'REINSTATEMENT')).toBe(
      'REINSTATED',
    );
    expect(deferralState(def('a') as never, undefined)).toBe('DEFERRED');
    expect(
      deferralReadView(def('a') as never, new Map()).superseded_by_id,
    ).toBeNull();
    expect(
      progressionReadView(prog('a') as never, new Map(), new Map(), NOW).status,
    ).toBe('CURRENT');
  });

  describe('holdsTertiaryCapability', () => {
    it('is false for an unknown capability or no role rows', () => {
      expect(holdsTertiaryCapability({}, 'nope' as never, SCHOOL)).toBe(false);
      expect(
        holdsTertiaryCapability({}, 'tertiary.progression.decide', SCHOOL),
      ).toBe(false);
    });

    it('does not let a role row for another school donate authority', () => {
      const rows = [{ role: 'dean', organization_id: SIBLING_SCHOOL }];
      expect(
        holdsTertiaryCapability(
          { roleRows: rows },
          'tertiary.progression.decide',
          SCHOOL,
        ),
      ).toBe(false);
      expect(
        holdsTertiaryCapability(
          { roleRows: rows },
          'tertiary.progression.decide',
          SIBLING_SCHOOL,
        ),
      ).toBe(true);
    });

    it('a row whose role does not carry the capability grants nothing', () => {
      expect(
        holdsTertiaryCapability(
          { roleRows: [{ role: 'student', organization_id: SCHOOL }] },
          'tertiary.progression.decide',
          SCHOOL,
        ),
      ).toBe(false);
    });
  });
});
