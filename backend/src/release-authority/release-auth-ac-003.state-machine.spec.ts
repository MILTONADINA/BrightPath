/**
 * RELEASE-AUTH-AC-003 (INV-AUTHZ-042): exact state machine through the durable
 * store. Database-level CAS/fence/append-only/terminal guarantees are proved
 * against real Postgres in
 * supabase/migrations/tests/release_authority_control_plane.test.mjs; this
 * suite proves the store's decisions, identifiers and lost-response handling.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { Prisma } from '@prisma/client';
import {
  RELEASE_ACTIVATION_EDGES,
  RELEASE_ACTIVATION_STATES,
  type ReleaseActivationState,
} from '../release-activation/release-activation-states';
import type { PrismaService } from '../prisma/prisma.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import {
  decideTransition,
  transitionIdempotencyKey,
  type TransitionRequest,
} from './release-authority-transition.helper';

const T = 'self-hosted:test-instance-1:local-test';
const M = `sha256:${'b'.repeat(64)}`;

function fakePrisma(state: ReleaseActivationState, opts: { cohort?: string | null; failCommit?: Error; concurrentWinner?: boolean } = {}) {
  const db = {
    activation: { manifest_digest: M, target_key: T, cohort_id: opts.cohort ?? null, state, row_version: 1, last_audit_id: 'a0' },
    fence: { target_key: T, generation: 0n, last_transition_at: new Date('2026-06-01T00:00:00Z') },
    audit: [] as Record<string, unknown>[],
  };
  const tx = {
    release_authority_activations: {
      findUnique: async () => ({ ...db.activation }),
      updateMany: async ({ where, data }: { where: { state: string; row_version: number }; data: { state: ReleaseActivationState; last_audit_id: string } }) => {
        // A concurrent winner committed between this transaction's read and its write.
        if (opts.concurrentWinner) db.activation.row_version += 1;
        if (db.activation.state !== where.state || db.activation.row_version !== where.row_version) return { count: 0 };
        Object.assign(db.activation, { state: data.state, row_version: db.activation.row_version + 1, last_audit_id: data.last_audit_id });
        return { count: 1 };
      },
    },
    release_authority_fences: {
      findUnique: async () => ({ ...db.fence }),
      updateMany: async ({ where, data }: { where: { generation: bigint }; data: { generation: bigint; last_transition_at: Date } }) => {
        if (db.fence.generation !== where.generation) return { count: 0 };
        Object.assign(db.fence, data);
        return { count: 1 };
      },
    },
    release_authority_audit: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = { ...data, id: `a${db.audit.length + 1}`, action: 'TRANSITION' };
        db.audit.push(row);
        return row;
      },
      findUnique: async ({ where }: { where: { intent_id: string } }) => db.audit.find((a) => a.intent_id === where.intent_id) ?? null,
    },
  };
  const prisma = {
    ...tx,
    $transaction: async (fn: (t: typeof tx) => Promise<unknown>) => {
      const snapshot = structuredClone({ activation: db.activation, fence: db.fence, audit: db.audit });
      try {
        const result = await fn(tx);
        if (opts.failCommit) throw opts.failCommit;
        return result;
      } catch (error) {
        Object.assign(db, snapshot); // rollback
        throw error;
      }
    },
  };
  return { db, store: new ReleaseAuthorityStore(prisma as unknown as PrismaService) };
}

const request = (from: ReleaseActivationState, to: ReleaseActivationState, extra: Partial<TransitionRequest> = {}): TransitionRequest => ({
  target_key: T,
  manifest_digest: M,
  from,
  to,
  expected_row_version: 1,
  intent_id: `intent-${from}-${to}`,
  request_id: 'req-1',
  actor_ref: 'owner',
  now: new Date('2026-06-02T00:00:00Z'),
  ...extra,
});

describe('RELEASE-AUTH-AC-003 exact state machine', () => {
  const pairs = RELEASE_ACTIVATION_STATES.flatMap((from) => RELEASE_ACTIVATION_STATES.map((to) => [from, to] as const));

  it.each(pairs)('%s -> %s commits only when it is an ADR-007 edge', async (from, to) => {
    const { store, db } = fakePrisma(from);
    const allowed = (RELEASE_ACTIVATION_EDGES[from] as readonly string[]).includes(to);
    const outcome = await store.transition(request(from, to));
    if (allowed) {
      expect(outcome).toEqual(expect.objectContaining({ outcome: 'COMMITTED', state: to, generation: 1n }));
      expect(db.fence.generation).toBe(1n);
      expect(db.audit).toHaveLength(1);
    } else {
      expect(outcome.outcome).toBe('REFUSED');
      expect(db.activation.state).toBe(from);
      expect(db.fence.generation).toBe(0n);
      expect(db.audit).toHaveLength(0);
    }
  });

  it('terminal states report TERMINAL_STATE (never resurrected)', () => {
    for (const terminal of ['REVOKED', 'EXPIRED', 'SUPERSEDED'] as const) {
      expect(decideTransition(terminal, 'ENABLED', null)).toBe('TERMINAL_STATE');
    }
  });

  it('a cohort manifest cannot become the ENABLED baseline', async () => {
    const { store } = fakePrisma('STAGED', { cohort: 'pilot' });
    expect(await store.transition(request('STAGED', 'ENABLED'))).toEqual({ outcome: 'REFUSED', code: 'COHORT_CANNOT_BE_BASELINE' });
  });

  it('a stale expected row_version is a CAS conflict and changes nothing', async () => {
    const { store, db } = fakePrisma('DISABLED');
    expect(await store.transition(request('DISABLED', 'STAGED', { expected_row_version: 7 }))).toEqual({ outcome: 'REFUSED', code: 'CAS_CONFLICT' });
    expect(db.audit).toHaveLength(0);
  });

  it('a concurrent winner between read and write is a CAS conflict and the loser rolls back', async () => {
    const { store, db } = fakePrisma('DISABLED', { concurrentWinner: true });
    expect(await store.transition(request('DISABLED', 'STAGED'))).toEqual({ outcome: 'REFUSED', code: 'CAS_CONFLICT' });
    expect(db.audit).toHaveLength(0);
    expect(db.fence.generation).toBe(0n);
  });

  it('a clock earlier than the last committed transition is refused', async () => {
    const { store } = fakePrisma('DISABLED');
    expect(await store.transition(request('DISABLED', 'STAGED', { now: new Date('2026-05-01T00:00:00Z') }))).toEqual({ outcome: 'REFUSED', code: 'CLOCK_ROLLBACK' });
  });

  it('a lost response replays by intent with the same effect identity, never a second commit', async () => {
    const { store, db } = fakePrisma('DISABLED');
    const first = await store.transition(request('DISABLED', 'STAGED'));
    const retry = await store.transition(request('DISABLED', 'STAGED', { request_id: 'req-2' }));
    expect(retry).toEqual({ ...first, outcome: 'REPLAYED' });
    expect(db.audit).toHaveLength(1);
    expect(db.fence.generation).toBe(1n);
  });

  it('reusing an intent for a different request is an intent conflict', async () => {
    const { store } = fakePrisma('DISABLED');
    await store.transition(request('DISABLED', 'STAGED', { intent_id: 'shared' }));
    expect(await store.transition(request('STAGED', 'ENABLED', { intent_id: 'shared', expected_row_version: 2 }))).toEqual({ outcome: 'REFUSED', code: 'INTENT_CONFLICT' });
  });

  it('a database error before commit is UNAVAILABLE and invents no effect identity', async () => {
    const preCommit = new Prisma.PrismaClientKnownRequestError('down', { code: 'P1001', clientVersion: 'test' });
    const { store, db } = fakePrisma('DISABLED', { failCommit: preCommit });
    expect(await store.transition(request('DISABLED', 'STAGED'))).toEqual({ outcome: 'UNAVAILABLE' });
    expect(db.audit).toHaveLength(0);
  });

  it('an unclassifiable failure with no visible commit is INDETERMINATE and names the intent', async () => {
    const { store } = fakePrisma('DISABLED', { failCommit: new Error('connection reset during COMMIT') });
    expect(await store.transition(request('DISABLED', 'STAGED'))).toEqual({ outcome: 'INDETERMINATE', intent_id: 'intent-DISABLED-STAGED' });
  });

  it('identifier namespaces stay disjoint: the idempotency key is none of intent/request/effect', async () => {
    const { store } = fakePrisma('DISABLED');
    const req = request('DISABLED', 'STAGED');
    const outcome = await store.transition(req);
    const key = transitionIdempotencyKey(req);
    expect([req.intent_id, req.request_id, 'effect_id' in outcome ? outcome.effect_id : '']).not.toContain(key);
    expect(transitionIdempotencyKey({ ...req, actor_ref: 'someone-else' })).not.toBe(key);
  });

  it('the SQL edge table in the migration equals RELEASE_ACTIVATION_EDGES', () => {
    const sql = readFileSync(
      join(__dirname, '../../../supabase/migrations/20261118140000_release_authority_control_plane.sql'),
      'utf8',
    );
    for (const [from, tos] of Object.entries(RELEASE_ACTIVATION_EDGES)) {
      if (tos.length === 0) continue;
      const line = sql.match(new RegExp(`WHEN '${from}'\\s+THEN to_state IN \\(([^)]*)\\)`));
      expect(line).not.toBeNull();
      const listed = [...line![1].matchAll(/'([A-Z]+)'/g)].map((m) => m[1]).sort();
      expect(listed).toEqual([...tos].sort());
    }
  });
});
