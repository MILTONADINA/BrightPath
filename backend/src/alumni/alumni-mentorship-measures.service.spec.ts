import { AlumniMentorshipMeasuresService } from './alumni-mentorship-measures.service';

const SCOPE = { tenantId: 't-1', organizationId: 'o-1', actorId: 'mentee-1' };
const INTENT = '33333333-3333-4333-8333-333333333333';
const PAST = new Date('2026-01-01T00:00:00Z');

function build(inventory: Record<string, unknown> | null, relState = 'ACTIVE', groups: unknown[] = []) {
  const tx = {
    mentorship_measures: { create: jest.fn((a) => Promise.resolve({ id: 'm-1', ...a.data })) },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    mentorship_measures: {
      findFirst: jest.fn().mockResolvedValue(null),
      groupBy: jest.fn().mockResolvedValue(groups),
    },
    mentorship_relationships: {
      findFirst: jest.fn().mockResolvedValue({ id: 'rel-1', mentor_user_id: 'mentor-1', mentee_user_id: 'mentee-1', state: relState }),
    },
    mentorship_event_inventories: { findFirst: jest.fn().mockResolvedValue(inventory) },
    mentorship_relationship_exits: { findMany: jest.fn().mockResolvedValue([{ relationship_id: 'rel-gone' }]) },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const scopes = { holds: jest.fn().mockResolvedValue(false) };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { svc: new AlumniMentorshipMeasuresService(prisma as any, scopes as any), prisma, tx };
}

const INVENTORY = {
  id: 'inv-1',
  measure_kinds: ['MEETING', 'CONNECTION'],
  approved_at: PAST,
  effective_from: PAST,
  effective_to: null,
  kill_switch: false,
};

const MEETING = { intent_id: INTENT, relationship_id: 'rel-1', kind: 'MEETING' as const, observed: true, occurred_at: new Date().toISOString() };

describe('AlumniMentorshipMeasuresService (feature 45)', () => {
  it('FR-007 US-45.5 without an approved inventory nothing is stored and the report says NOT_COLLECTED', async () => {
    const { svc, tx } = build(null);
    await expect(svc.recordMeasure(SCOPE, MEETING)).resolves.toEqual({ collected: false, status: 'NOT_COLLECTED' });
    expect(tx.mentorship_measures.create).not.toHaveBeenCalled();
    const report = await svc.report(SCOPE);
    expect(report.inventoryId).toBeNull();
    expect(report.measures.every((m) => m.status === 'NOT_COLLECTED')).toBe(true);
  });

  it('FR-007 under an inventory only covered kinds are collected; withdrawal stops collection', async () => {
    const { svc, tx } = build(INVENTORY);
    await expect(svc.recordMeasure(SCOPE, MEETING)).resolves.toMatchObject({ collected: true });
    expect(tx.mentorship_measures.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: 't-1', organization_id: 'o-1', inventory_id: 'inv-1',
    });
    await expect(build(INVENTORY).svc.recordMeasure(SCOPE, { ...MEETING, kind: 'FEEDBACK' })).resolves.toMatchObject({
      collected: false,
    });
    await expect(build(INVENTORY, 'ENDED').svc.recordMeasure(SCOPE, MEETING)).resolves.toMatchObject({ collected: false });
  });

  it('US-45.5 the report states exact completeness, excludes withdrawn pairs and suppresses small cohorts', async () => {
    const { svc, prisma } = build(INVENTORY, 'ACTIVE', [
      { observed: true, _count: { _all: 6 } },
      { observed: false, _count: { _all: 2 } },
    ]);
    const report = await svc.report(SCOPE);
    expect(report.measures.find((m) => m.kind === 'MEETING')).toEqual({
      kind: 'MEETING', status: 'COLLECTED', observed: 6, denominator: 8, missing: 2, completeness: 0.75,
    });
    expect(report.measures.find((m) => m.kind === 'OUTCOME')).toEqual({ kind: 'OUTCOME', status: 'NOT_COLLECTED' });
    expect(prisma.mentorship_measures.groupBy.mock.calls[0][0].where.relationship_id).toEqual({ notIn: ['rel-gone'] });
    const small = build(INVENTORY, 'ACTIVE', [{ observed: true, _count: { _all: 2 } }]);
    expect((await small.svc.report(SCOPE)).measures[0]).toEqual({ kind: 'CONNECTION', status: 'SUPPRESSED' });
  });
});
