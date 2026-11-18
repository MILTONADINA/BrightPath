import { ErrorCode } from '../common/errors/error-codes';
import { tertiaryClock } from './tertiary-db.helper';
import {
  appealState,
  deferralState,
  evidenceSummary,
  holdsTertiaryCapability,
} from './tertiary-progression-read.helper';
import { TertiaryProgressionReadService } from './tertiary-progression-read.service';
import { SCHOOL, SIBLING_SCHOOL, TENANT, actorFor } from './tertiary.spec-helper';

const NOW = new Date('2026-06-15T10:00:00Z');
const SCOPE = { tenant_id: TENANT, organization_id: SCHOOL };
const notFound = { response: { code: ErrorCode.TERTIARY_NOT_FOUND } };
const Q = { organization_id: SCHOOL };
const ACTIONS = { decide: true, discontinue: false };

function prismaMock() {
  const t = () => ({
    findMany: jest.fn().mockResolvedValue([]),
    findFirst: jest.fn().mockResolvedValue(null),
  });
  return {
    organizations: {
      findFirst: jest.fn(async ({ where }) =>
        where.id === SCHOOL && where.tenant_id === TENANT ? { id: SCHOOL } : null,
      ),
    },
    tertiary_progression_decisions: t(),
    tertiary_policy_versions: t(),
    tertiary_deferral_decisions: t(),
  };
}
const argsOf = (fn: jest.Mock, call = 0) => fn.mock.calls[call][0];

const decision = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  learner_ref: 'L1',
  kind: 'STANDING',
  outcome_code: 'GOOD',
  rule_version_id: 'rule-1',
  calculation_version: 'c1',
  evidence: { calculation_version: 'c1', calculated_value: '3.2', source_ref: ' ', secret: 'x' },
  support_start: null,
  support_end: null,
  notice_ref: 'N',
  appeal_until: new Date(NOW.getTime() + 1000),
  version_no: 1,
  supersedes_id: null,
  created_at: NOW,
  ...over,
});
const deferral = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  learner_ref: 'L1',
  kind: 'DEFERRAL',
  outcome: 'APPROVED',
  effective_from: NOW,
  effective_to: null,
  version_no: 1,
  supersedes_id: null,
  ...over,
});

describe('TertiaryProgressionReadService', () => {
  let p: ReturnType<typeof prismaMock>;
  let svc: TertiaryProgressionReadService;
  const actor = actorFor();
  beforeEach(() => {
    p = prismaMock();
    svc = new TertiaryProgressionReadService(p as never);
    jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW);
  });
  afterEach(() => jest.restoreAllMocks());

  it('denies a school outside the actor scope', async () => {
    const q = { organization_id: SIBLING_SCHOOL } as never;
    await expect(svc.listDecisions(actor, q, ACTIONS)).rejects.toMatchObject(notFound);
    await expect(svc.listDeferrals(actor, q, {} as never)).rejects.toMatchObject(notFound);
    await expect(svc.consequences(actor, 'd', q)).rejects.toMatchObject(notFound);
    expect(p.organizations.findFirst).not.toHaveBeenCalled();
  });

  describe('listDecisions', () => {
    it('projects rule version, lineage and the evidence allowlist', async () => {
      p.tertiary_progression_decisions.findMany
        .mockResolvedValueOnce([
          decision('d1', { support_start: NOW, support_end: NOW }),
          decision('d2', { rule_version_id: 'rule-unknown', evidence: ['x'], appeal_until: NOW }),
        ])
        .mockResolvedValueOnce([{ id: 'd3', supersedes_id: 'd1' }]);
      p.tertiary_policy_versions.findMany.mockResolvedValue([{ id: 'rule-1', version_no: 4 }]);
      const out = await svc.listDecisions(
        actor,
        { ...Q, learner_ref: 'L1', kind: 'STANDING' } as never,
        ACTIONS,
      );
      expect(argsOf(p.tertiary_progression_decisions.findMany).where).toEqual({
        ...SCOPE,
        learner_ref: 'L1',
        kind: 'STANDING',
      });
      expect(argsOf(p.tertiary_progression_decisions.findMany, 1).where).toEqual({
        ...SCOPE,
        supersedes_id: { in: ['d1', 'd2'] },
      });
      expect(argsOf(p.tertiary_policy_versions.findMany).where).toEqual({
        ...SCOPE,
        id: { in: ['rule-1', 'rule-unknown'] },
        policy_kind: 'progression.standing',
      });
      expect(out.actions).toBe(ACTIONS);
      const [d1, d2] = out.data;
      expect(d1).toMatchObject({
        rule_version_no: 4,
        support_start: '2026-06-15',
        status: 'SUPERSEDED',
        superseded_by_id: 'd3',
        appeal_state: 'WINDOW_OPEN',
        evidence_summary: { calculation_version: 'c1', calculated_value: '3.2', source_ref: null },
      });
      expect(d1.evidence_summary).not.toHaveProperty('secret');
      expect(d2).toMatchObject({
        rule_version_no: null,
        support_start: null,
        status: 'CURRENT',
        appeal_state: 'WINDOW_CLOSED',
        evidence_summary: { calculation_version: null, calculated_value: null, source_ref: null },
      });
    });

    it('filters by lineage status after projection', async () => {
      p.tertiary_progression_decisions.findMany
        .mockResolvedValueOnce([decision('d1'), decision('d2')])
        .mockResolvedValueOnce([{ id: 'd9', supersedes_id: 'd1' }]);
      const out = await svc.listDecisions(actor, { ...Q, status: 'CURRENT' } as never, ACTIONS);
      expect(out.data.map((d) => d.id)).toEqual(['d2']);
    });

    it('an empty page reads no successors or rules', async () => {
      const out = await svc.listDecisions(actor, Q as never, ACTIONS);
      expect(out).toEqual({ data: [], next_cursor: null, actions: ACTIONS });
      expect(p.tertiary_policy_versions.findMany).not.toHaveBeenCalled();
      expect(argsOf(p.tertiary_progression_decisions.findMany).where).toEqual(SCOPE);
    });
  });

  describe('listDeferrals', () => {
    it('derives the minimal ordinary state', async () => {
      p.tertiary_deferral_decisions.findMany
        .mockResolvedValueOnce([
          deferral('f1', { effective_to: NOW }),
          deferral('f2'),
          deferral('f3', { outcome: 'REFUSED' }),
          deferral('f4', { kind: 'REINSTATEMENT', supersedes_id: 'f1' }),
        ])
        .mockResolvedValueOnce([
          { id: 'f4', kind: 'REINSTATEMENT', supersedes_id: 'f1' },
          { id: 'f5', kind: 'DEFERRAL', supersedes_id: 'f2' },
          { id: 'f6', kind: 'DEFERRAL', supersedes_id: null },
        ]);
      const out = await svc.listDeferrals(actor, { ...Q, learner_ref: 'L1', kind: 'DEFERRAL' } as never, { decide: true, read_reason: false });
      expect(argsOf(p.tertiary_deferral_decisions.findMany).where).toEqual({ ...SCOPE, learner_ref: 'L1', kind: 'DEFERRAL' });
      expect(argsOf(p.tertiary_deferral_decisions.findMany, 1).where).toEqual({
        ...SCOPE,
        supersedes_id: { in: ['f1', 'f2', 'f3', 'f4'] },
      });
      expect(out.data.map((d) => d.state)).toEqual(['REINSTATED', 'DEFERRED', 'REFUSED', 'REINSTATEMENT']);
      expect(out.data[0]).toMatchObject({ effective_from: '2026-06-15', effective_to: '2026-06-15', superseded_by_id: 'f4' });
      expect(out.data[1]).toMatchObject({ effective_to: null, superseded_by_id: 'f5' });
      expect(out.data[0]).not.toHaveProperty('reason');
    });

    it('an empty page reads no successors', async () => {
      const out = await svc.listDeferrals(actor, Q as never, {} as never);
      expect(out.data).toEqual([]);
      expect(p.tertiary_deferral_decisions.findMany).toHaveBeenCalledTimes(1);
    });
  });

  describe('consequences', () => {
    it('hides a deferral outside the school', async () => {
      await expect(svc.consequences(actor, 'f1', Q as never)).rejects.toMatchObject(notFound);
      expect(argsOf(p.tertiary_deferral_decisions.findFirst).where).toEqual({ id: 'f1', ...SCOPE });
    });
    it('returns recorded objects and normalises non-objects', async () => {
      p.tertiary_deferral_decisions.findFirst.mockResolvedValueOnce({
        id: 'f1',
        consequences: { fee: 'HOLD' },
        revalidation: { checked: true },
      });
      expect(await svc.consequences(actor, 'f1', Q as never)).toEqual({
        deferral_id: 'f1',
        consequences: { fee: 'HOLD' },
        revalidation: { checked: true },
      });
      p.tertiary_deferral_decisions.findFirst.mockResolvedValueOnce({
        id: 'f2',
        consequences: ['bad'],
        revalidation: null,
      });
      expect(await svc.consequences(actor, 'f2', Q as never)).toEqual({
        deferral_id: 'f2',
        consequences: {},
        revalidation: null,
      });
    });
  });
});

describe('progression read helpers', () => {
  it('evidenceSummary ignores null and non-string values', () => {
    expect(evidenceSummary(null)).toEqual({ calculation_version: null, calculated_value: null, source_ref: null });
    expect(evidenceSummary({ calculated_value: 3 }).calculated_value).toBeNull();
  });
  it('appealState closes at the deadline', () => {
    expect(appealState(NOW, NOW)).toBe('WINDOW_CLOSED');
  });
  it('deferralState prefers kind, then refusal, then reinstatement', () => {
    expect(deferralState(deferral('x', { kind: 'REINSTATEMENT', outcome: 'REFUSED' }), undefined)).toBe('REINSTATEMENT');
    expect(deferralState(deferral('x', { outcome: 'REFUSED' }), 'REINSTATEMENT')).toBe('REFUSED');
  });
  it('holdsTertiaryCapability needs a granting role row in that school', () => {
    const dean = { roleRows: [{ role: 'dean', organization_id: SCHOOL }] } as never;
    expect(holdsTertiaryCapability(dean, 'tertiary.progression.decide', SCHOOL)).toBe(true);
    expect(holdsTertiaryCapability(dean, 'tertiary.progression.decide', SIBLING_SCHOOL)).toBe(false);
    expect(holdsTertiaryCapability({} as never, 'tertiary.progression.decide', SCHOOL)).toBe(false);
    expect(
      holdsTertiaryCapability(
        { roleRows: [{ role: 'lecturer', organization_id: SCHOOL }] } as never,
        'tertiary.progression.decide',
        SCHOOL,
      ),
    ).toBe(false);
    expect(holdsTertiaryCapability(dean, 'tertiary.unknown' as never, SCHOOL)).toBe(false);
  });
});
