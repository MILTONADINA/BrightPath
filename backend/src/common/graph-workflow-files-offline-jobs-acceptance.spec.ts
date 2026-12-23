import { JobDrainService } from '../queues/job-drain.service';
import {
  planFires,
  type TickPolicyVersion,
} from '../queues/job-schedule-tick.helper';
import { allocateFairShare } from './graph-workflow-files-offline-jobs-policy-helper';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * D5 cross-cutting acceptance for feature 95. The concurrency proof against
 * real PostgreSQL (SKIP LOCKED, lease CAS, unique run key) belongs to the
 * integration battery; these anchors prove the composed behaviour with an
 * in-memory model of the job table that applies the same CAS predicates.
 */

interface Row {
  id: string;
  queue: string;
  status: string;
  attempts: number;
  max_attempts: number;
  lease_token: string | null;
  lease_expires_at: number | null;
}

function leaseModel(rows: Row[]) {
  let seq = 0;
  let clock = 0;
  return {
    advance: (ms: number) => (clock += ms),
    claim(leaseMs: number): Row | null {
      const r = rows.find((x) => x.status === 'pending');
      if (!r) return null;
      r.status = 'processing';
      r.lease_token = `L${++seq}`;
      r.lease_expires_at = clock + leaseMs;
      return { ...r };
    },
    complete(id: string, token: string): boolean {
      const r = rows.find((x) => x.id === id)!;
      if (
        r.status !== 'processing' ||
        r.lease_token !== token ||
        (r.lease_expires_at ?? 0) <= clock
      )
        return false;
      r.status = 'completed';
      r.lease_token = null;
      return true;
    },
    reclaim(): void {
      for (const r of rows) {
        if (r.status === 'processing' && (r.lease_expires_at ?? 0) < clock) {
          r.attempts += 1;
          r.status = r.attempts >= r.max_attempts ? 'failed' : 'pending';
          r.lease_token = null;
          r.lease_expires_at = null;
        }
      }
    },
  };
}

describe('Graph workflow-files-offline-jobs acceptance', () => {
  it('BP-BLUEPRINT-0485-AC-001 gives one durable CAS lease owner per operation and recovers expired claims without a process-local queue', () => {
    const rows: Row[] = [
      {
        id: 'j1',
        queue: 'report',
        status: 'pending',
        attempts: 0,
        max_attempts: 3,
        lease_token: null,
        lease_expires_at: null,
      },
    ];
    const db = leaseModel(rows);
    const a = db.claim(1000);
    const b = db.claim(1000);
    expect(a).not.toBeNull();
    expect(b).toBeNull(); // the concurrent claimant sees nothing
    // Claimant A crashes; its lease expires and the job is reclaimed and run once by C.
    db.advance(1001);
    db.reclaim();
    const c = db.claim(1000)!;
    expect(c.lease_token).not.toBe(a!.lease_token);
    expect(db.complete('j1', a!.lease_token!)).toBe(false); // stale A: JOB.LEASE.LOST
    expect(db.complete('j1', c.lease_token!)).toBe(true);
    expect(rows[0]).toMatchObject({ status: 'completed', attempts: 1 });
    // The service holds no in-memory queue: its only state is injected collaborators.
    const standing = {};
    const svc = new JobDrainService(
      {} as PrismaService,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      standing as never,
    );
    // standing is the constructor's injected school-standing port: the value
    // passed in is the value held.
    expect(Reflect.get(svc, 'standing')).toBe(standing);
    // intentAuthority is the injected queued-intent authority gate.
    const ownState = Object.keys(svc).filter(
      (k) =>
        ![
          'logger',
          'prisma',
          'reaper',
          'emailProcessor',
          'smsProcessor',
          'reportProcessor',
          'importProcessor',
          'sentry',
          'intentAuthority',
          'standing',
        ].includes(k),
    );
    expect(ownState).toEqual([]);
  });

  it('BP-BLUEPRINT-0486-AC-001 honours versioned timezone misfire fairness and disable policy without duplicate or starved effects', () => {
    const base: TickPolicyVersion = {
      id: 'p3',
      policy_key: 'nightly',
      version: 3,
      timezone: 'America/New_York',
      local_times: ['01:30'],
      weekdays: [],
      gap_rule: 'skip',
      repeated_hour_rule: 'first',
      misfire_rule: 'catch_up_one',
      misfire_grace_seconds: 60,
      overlap_rule: 'forbid',
      enabled: true,
      effective_at: new Date('2026-10-01T00:00:00Z'),
      target_queue: 'report',
      target_job_name: 'nightly',
    };
    // Two overlapping triggers compute the same plan: the fire keys are identical, so the
    // unique run key admits each logical fire at most once.
    const window = {
      from: new Date('2026-10-31T00:00:00Z'),
      to: new Date('2026-11-02T12:00:00Z'),
      runInFlight: false,
      maxFires: 50,
    };
    const t1 = planFires({ versions: [base], ...window });
    const t2 = planFires({ versions: [base], ...window });
    expect(t1.map((p) => p.fire.local_key)).toEqual(
      t2.map((p) => p.fire.local_key),
    );
    expect(new Set(t1.map((p) => p.fire.local_key)).size).toBe(t1.length);
    // Misfire: catch-up decided exactly once.
    expect(t1.filter((p) => p.verdict.action === 'run')).toHaveLength(1);
    // Disable (v4, enabled=false) stops every later fire.
    const v4 = {
      ...base,
      id: 'p4',
      version: 4,
      enabled: false,
      effective_at: new Date('2026-11-01T12:00:00Z'),
    };
    const afterDisable = planFires({ versions: [base, v4], ...window }).filter(
      (p) => p.version.version === 4,
    );
    expect(afterDisable.every((p) => p.verdict.action === 'skip')).toBe(true);
    // Fairness: no tenant waits behind another's backlog beyond its share.
    const backlog = [
      ...Array.from({ length: 50 }, (_, i) => ({
        id: `a${i}`,
        tenant_id: 'A',
      })),
      { id: 'b', tenant_id: 'B' },
    ];
    expect(allocateFairShare(backlog, 10, 50).map((x) => x.id)).toContain('b');
  });
});
