import type { PrismaService } from '../prisma/prisma.service';
import { SecurityRoundObservationsService } from './security-round-observations.service';
import {
  actorOf,
  SCHOOL_A,
  SCHOOL_B,
  SecurityOpsFakeDb,
  TENANT,
} from './security-ops-fake-db.spec-helper';

const OFFICER = '33333333-3333-4333-8333-333333333333';
const OTHER_OFFICER = '66666666-6666-4666-8666-666666666666';
const ROUND = '77777777-7777-4777-8777-777777777777';
const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const windowStart = new Date('2026-05-01T20:00:00Z');
const windowEnd = new Date('2026-05-01T22:00:00Z');
const inWindow = '2026-05-01T21:00:00.000Z';
const nextDay = new Date('2026-05-02T08:00:00Z');

function setup(
  rule: unknown = {
    requireLocationFix: true,
    requireCaptureInWindow: true,
    allowLate: false,
  },
) {
  const db = new SecurityOpsFakeDb();
  db.seed('security_round_assignments', {
    id: uuid(900),
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    round_id: ROUND,
    officer_id: OFFICER,
    window_start: windowStart,
    window_end: windowEnd,
    required_checkpoints: ['Gate A', 'Gate B', 'Gate C'],
    completion_rule: rule,
  });
  const service = new SecurityRoundObservationsService(
    db as unknown as PrismaService,
  );
  return { db, service, actor: actorOf(OFFICER) };
}

const obs = (n: number, checkpoint: string, location_present = false) => ({
  id: uuid(n),
  checkpoint,
  captured_at: inWindow,
  location_present,
});

describe('SecurityRoundObservationsService', () => {
  it('FR-010 FR-012: stores provenance and reconciles an offline duplicate to one observation', async () => {
    const { db, service, actor } = setup();
    const first = await service.record(actor, ROUND, obs(1, 'Gate A'), nextDay);
    expect(first.outcome).toBe('recorded');
    expect(first.observation).toMatchObject({
      late: true,
      location_present: false,
      synced_at: nextDay,
    });
    const again = await service.record(
      actor,
      ROUND,
      obs(1, 'Gate A'),
      new Date('2026-05-02T09:00:00Z'),
    );
    expect(again.outcome).toBe('duplicate_reconciled');
    expect(again.observation.synced_at).toEqual(nextDay);
    expect(db.rows('security_round_observations')).toHaveLength(1);
  });

  it('FR-011 US-33.2: never fabricates completion from offline, no-fix, late captures', async () => {
    const { service, actor } = setup();
    for (const [n, cp] of [
      [1, 'Gate A'],
      [2, 'Gate B'],
      [3, 'Gate C'],
    ] as const) {
      await service.record(actor, ROUND, obs(n, cp), nextDay);
    }
    const view = await service.get(actor, ROUND);
    expect(view.state).not.toBe('completed');
    expect(view.progress).toBe('3 of 3 checkpoints observed');
  });

  it('FR-011: completes a control round whose observations satisfy the rule', async () => {
    const { service, actor } = setup();
    const onTime = new Date('2026-05-01T21:30:00Z');
    for (const [n, cp] of [
      [1, 'Gate A'],
      [2, 'Gate B'],
      [3, 'Gate C'],
    ] as const) {
      await service.record(actor, ROUND, obs(n, cp, true), onTime);
    }
    expect((await service.get(actor, ROUND)).state).toBe('completed');
  });

  it('FR-010 FR-012: refuses another officer with ROUND_NOT_ASSIGNED and never re-owns the row', async () => {
    const { db, service, actor } = setup();
    await service.record(actor, ROUND, obs(1, 'Gate A'), nextDay);
    const other = actorOf(OTHER_OFFICER);
    await expect(
      service.record(other, ROUND, obs(1, 'Gate A'), nextDay),
    ).rejects.toMatchObject({ code: 'SECURITY.ROUND.NOT_ASSIGNED' });
    await expect(
      service.record(other, ROUND, obs(2, 'Gate B'), nextDay),
    ).rejects.toMatchObject({ code: 'SECURITY.ROUND.NOT_ASSIGNED' });
    expect(db.rows('security_round_observations')[0].officer_id).toBe(OFFICER);
    await expect(service.get(other, ROUND)).rejects.toMatchObject({
      code: 'SECURITY.RECORD.NOT_FOUND',
    });
  });

  it('FR-012: answers another school non-disclosingly and rejects a capture ahead of server time', async () => {
    const { service } = setup();
    await expect(
      service.record(
        actorOf(OFFICER, SCHOOL_B),
        ROUND,
        obs(1, 'Gate A'),
        nextDay,
      ),
    ).rejects.toMatchObject({ code: 'SECURITY.RECORD.NOT_FOUND' });
    await expect(
      service.record(
        actorOf(OFFICER),
        ROUND,
        { ...obs(2, 'Gate A'), captured_at: '2026-05-02T08:10:00.000Z' },
        nextDay,
      ),
    ).rejects.toMatchObject({ code: 'SYNC.ROUND_TIME_AHEAD' });
  });
});
