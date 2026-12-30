/**
 * Feature 15 whole-row proof for FR-015 (BP-RELEASE-ACTIVATION-001).
 *
 * Runs the production ReleaseActivationService and profile read over one
 * stateful in-memory store whose $transaction rolls back on error, so the
 * atomic receipt, compare-and-set and "a failed transition retains the last
 * committed state" clauses are exercised on state, not on mock call counts.
 *
 * Production today: no role holds the release-authority capability and the
 * default verifier, readiness and revalidation ports deny everything (ADR-007
 * is proposed), so no profile can leave DISABLED. The proof therefore grants
 * the capability and injects passing ports, as the US-15.6 spec does.
 */
const mockCapabilityGate = { allow: true };
jest.mock(
  '../common/capabilities/durable-process-release-comms.capabilities',
  () => {
    const actual = jest.requireActual(
      '../common/capabilities/durable-process-release-comms.capabilities',
    );
    return {
      ...actual,
      assertDurableProcessCapability: (capability: string, roles: string[]) => {
        if (!mockCapabilityGate.allow)
          actual.assertDurableProcessCapability(capability, roles);
      },
    };
  },
);

import { Test } from '@nestjs/testing';
import { ReleaseActivationService } from './release-activation.service';
import { DurableProcessActivationTransitionDto } from './dto/release-activation.dto';
import { PrismaService } from '../prisma/prisma.service';
import {
  RELEASE_ACTIVATION_STATES,
  type ReleaseActivationState,
  allowedNextReleaseActivationStates,
  isReleaseActivationState,
} from './release-activation-states';
import {
  RELEASE_AUTHORITY_VERIFIER,
  RELEASE_READINESS_EVALUATOR,
  RELEASE_REVALIDATION_EVALUATOR,
  type ReleaseAuthorityVerifier,
  type ReleaseReadinessEvaluator,
  type ReleaseRevalidationCheck,
  type ReleaseRevalidationEvaluator,
} from './release-activation-ports';
import { ErrorCode } from '../common/errors/error-codes';

const PROFILE = 'FIRST_SCHOOL_PORTAL_V1';
const V7 = `sha256:${'7'.repeat(64)}`;
const V8 = `sha256:${'8'.repeat(64)}`;
const ACTOR = { id: '00000000-0000-4000-8000-000000000001', roles: ['x'] };

type Row = Record<string, unknown>;

function fieldMatches(have: unknown, want: unknown): boolean {
  if (want === undefined) return true;
  if (want && typeof want === 'object' && !Array.isArray(want)) {
    const w = want as { not?: unknown; in?: unknown[] };
    if ('not' in w) return have !== w.not;
    if ('in' in w) return (w.in ?? []).includes(have);
  }
  return have === want;
}

function where(rows: Row[], w: Row = {}): Row[] {
  return rows.filter((r) =>
    Object.entries(w).every(([k, v]) => fieldMatches(r[k], v)),
  );
}

function store() {
  let activations: Row[] = [];
  let receipts: Row[] = [];
  let seq = 0;
  const db = {
    release_activations: {
      findUnique: async ({ where: w }: { where: Row }) => {
        const key = w.profile_id_manifest_digest as Row;
        return where(activations, key)[0] ?? null;
      },
      findFirst: async ({
        where: w,
        orderBy,
      }: {
        where: Row;
        orderBy?: Row;
      }) => {
        const hits = where(activations, w);
        if (orderBy?.manifest_sequence === 'desc')
          hits.sort((a, b) =>
            (b.manifest_sequence as bigint) > (a.manifest_sequence as bigint)
              ? 1
              : -1,
          );
        return hits[0] ?? null;
      },
      findMany: async ({ where: w, take }: { where: Row; take?: number }) =>
        where(activations, w).slice(0, take ?? 100),
      updateMany: async ({ where: w, data }: { where: Row; data: Row }) => {
        const hits = where(activations, w);
        for (const r of hits) {
          Object.assign(r, data, {
            row_version: (r.row_version as number) + 1,
          });
        }
        return { count: hits.length };
      },
      create: async ({ data }: { data: Row }) => {
        const row = { id: `act-${++seq}`, ...data };
        activations.push(row);
        return row;
      },
    },
    release_receipts: {
      findFirst: async ({ where: w }: { where: Row }) =>
        where(receipts, w)[0] ?? null,
      create: async ({ data }: { data: Row }) => {
        const row = {
          ...data,
          receipt_id: `receipt-${++seq}`,
          committed_at: new Date('2026-12-11T08:00:00.000Z'),
        };
        receipts.push(row);
        return row;
      },
    },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      const snapshot = {
        activations: activations.map((r) => ({ ...r })),
        receipts: receipts.map((r) => ({ ...r })),
      };
      try {
        return await fn(db);
      } catch (error) {
        activations = snapshot.activations;
        receipts = snapshot.receipts;
        throw error;
      }
    },
  };
  return {
    db,
    activations: () => activations,
    receipts: () => receipts,
    /** Simulate a concurrent writer moving the row underneath a transition. */
    bump: (digest: string) => {
      const r = activations.find((a) => a.manifest_digest === digest);
      if (r) r.row_version = (r.row_version as number) + 1;
    },
  };
}

function verifier(sequence: bigint, ops = ['attendance.mark']) {
  const state = { ok: true, sequence, expiresAt: null as Date | null };
  const port: ReleaseAuthorityVerifier = {
    verify: async () =>
      state.ok
        ? {
            ok: true,
            signers: ['signer-a', 'signer-b'],
            manifestSequence: state.sequence,
            manifestExpiresAt: state.expiresAt,
            operations: ops,
            rollbackAuthorized: false,
          }
        : { ok: false, reason: 'SIGNATURE_INVALID' },
  };
  return { port, state };
}

const readiness = (ready: boolean): ReleaseReadinessEvaluator => ({
  evaluate: async () =>
    ready ? { ready: true, notReady: [] } : { ready: false, notReady: ['r1'] },
});

const revalidation = (
  passed: ReleaseRevalidationCheck[],
): ReleaseRevalidationEvaluator => ({
  revalidate: async () => ({ passed }),
});

const ALL_FIVE: ReleaseRevalidationCheck[] = [
  'DEPENDENCY',
  'AUTHORITY',
  'CONFIGURATION',
  'COMPATIBILITY',
  'HEALTH',
];

let n = 0;
const move = (to_state: ReleaseActivationState, manifest_digest = V7) =>
  Object.assign(new DurableProcessActivationTransitionDto(), {
    to_state,
    manifest_digest,
    receipt_ref: 'envelope-1',
    intent_id: `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
  });

describe('feature 15 release activation row (US-15.6)', () => {
  it('feature 15 BP-RELEASE-ACTIVATION-001 FR-015: per-profile activation is an audited state machine over one manifest version: only the listed edges move, terminal states stay terminal, a failed transition keeps the last committed state with a typed receipt, ENABLED needs RELEASE-READY, re-enabling needs fresh validation, history survives, and failing authority exposes no operation', async () => {
    // The edge table is exactly the row's table; NOT_LISTED is no state.
    const table = Object.fromEntries(
      RELEASE_ACTIVATION_STATES.map((s) => [
        s,
        [...allowedNextReleaseActivationStates(s)].sort(),
      ]),
    );
    expect(table).toEqual({
      DISABLED: ['EXPIRED', 'REVOKED', 'STAGED', 'SUPERSEDED'],
      STAGED: ['DISABLED', 'ENABLED', 'EXPIRED', 'REVOKED', 'SUPERSEDED'],
      ENABLED: ['EXPIRED', 'REVOKED', 'SUPERSEDED', 'SUSPENDED'],
      SUSPENDED: ['ENABLED', 'EXPIRED', 'REVOKED', 'SUPERSEDED'],
      REVOKED: [],
      EXPIRED: [],
      SUPERSEDED: [],
    });
    expect(isReleaseActivationState('NOT_LISTED')).toBe(false);

    const s = store();
    const auth = verifier(7n);
    let ready = false;
    let passed: ReleaseRevalidationCheck[] = [];
    const readinessPort: ReleaseReadinessEvaluator = {
      evaluate: (p, d) => readiness(ready).evaluate(p, d),
    };
    const revalidationPort: ReleaseRevalidationEvaluator = {
      revalidate: (p, d) => revalidation(passed).revalidate(p, d),
    };
    const mod = await Test.createTestingModule({
      providers: [
        ReleaseActivationService,
        { provide: PrismaService, useValue: s.db },
        { provide: RELEASE_AUTHORITY_VERIFIER, useValue: auth.port },
        { provide: RELEASE_READINESS_EVALUATOR, useValue: readinessPort },
        { provide: RELEASE_REVALIDATION_EVALUATOR, useValue: revalidationPort },
      ],
    }).compile();
    const svc = mod.get(ReleaseActivationService);
    const profile = () => svc.getProfile(PROFILE, ACTOR);
    const stateOf = () =>
      s.activations().find((a) => a.manifest_digest === V7)?.state;

    // DISABLED -> ENABLED is not an edge: typed REJECTED receipt, no row.
    await expect(
      svc.transition(PROFILE, move('ENABLED'), ACTOR),
    ).rejects.toMatchObject({
      code: ErrorCode.RELEASE_ACTIVATION_FORBIDDEN_EDGE,
    });
    expect(s.activations()).toEqual([]);

    // STAGED commits its receipt and the activation together.
    await svc.transition(PROFILE, move('STAGED'), ACTOR);
    expect(stateOf()).toBe('STAGED');
    expect((await profile()).operations).toEqual([]);

    // ENABLED before RELEASE-READY is refused; the state stays STAGED.
    await expect(
      svc.transition(PROFILE, move('ENABLED'), ACTOR),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_ACTIVATION_NOT_READY });
    expect(stateOf()).toBe('STAGED');

    // A concurrent writer makes the compare-and-set fail: the receipt written
    // inside the transaction is rolled back with it, nothing partially moves.
    ready = true;
    const receiptsBefore = s.receipts().length;
    const realUpdate = s.db.release_activations.updateMany;
    s.db.release_activations.updateMany = async (args) => {
      s.bump(V7);
      return realUpdate(args);
    };
    await expect(
      svc.transition(PROFILE, move('ENABLED'), ACTOR),
    ).rejects.toMatchObject({
      code: ErrorCode.RELEASE_ACTIVATION_STATE_CONFLICT,
    });
    s.db.release_activations.updateMany = realUpdate;
    expect(stateOf()).toBe('STAGED');
    expect(
      s
        .receipts()
        .slice(receiptsBefore)
        .map((r) => [r.outcome, r.failure_code]),
    ).toEqual([['REJECTED', ErrorCode.RELEASE_ACTIVATION_STATE_CONFLICT]]);

    // RELEASE-READY: ENABLED commits and the verified operations are exposed.
    await svc.transition(PROFILE, move('ENABLED'), ACTOR);
    expect(stateOf()).toBe('ENABLED');
    expect((await profile()).operations).toEqual(['attendance.mark']);

    // Invalid or expired authority exposes nothing while still ENABLED.
    auth.state.ok = false;
    expect((await profile()).operations).toEqual([]);
    auth.state.ok = true;
    auth.state.expiresAt = new Date('2000-01-01T00:00:00.000Z');
    expect((await profile()).operations).toEqual([]);
    auth.state.expiresAt = null;

    // Suspend, then re-enable: partial fresh validation is refused.
    await svc.transition(PROFILE, move('SUSPENDED'), ACTOR);
    expect((await profile()).operations).toEqual([]);
    passed = ALL_FIVE.slice(0, 3);
    await expect(
      svc.transition(PROFILE, move('ENABLED'), ACTOR),
    ).rejects.toMatchObject({
      code: ErrorCode.RELEASE_ACTIVATION_REVALIDATION_FAILED,
    });
    expect(stateOf()).toBe('SUSPENDED');
    passed = ALL_FIVE;
    await svc.transition(PROFILE, move('ENABLED'), ACTOR);
    expect(stateOf()).toBe('ENABLED');

    // Revoke: terminal for this manifest version; nothing leaves it.
    const historyBefore = s.receipts().map((r) => r.receipt_id);
    await svc.transition(PROFILE, move('REVOKED'), ACTOR);
    const reopen: ReleaseActivationState[] = [
      'STAGED',
      'ENABLED',
      'DISABLED',
      'SUSPENDED',
    ];
    for (const to of reopen) {
      await expect(
        svc.transition(PROFILE, move(to), ACTOR),
      ).rejects.toMatchObject({
        code: ErrorCode.RELEASE_ACTIVATION_FORBIDDEN_EDGE,
      });
    }
    expect(stateOf()).toBe('REVOKED');
    expect((await profile()).operations).toEqual([]);
    // Revocation appended; it erased no earlier receipt.
    expect(
      s
        .receipts()
        .map((r) => r.receipt_id)
        .slice(0, historyBefore.length),
    ).toEqual(historyBefore);

    // Recovery stages a NEW signed version (sequence 8), never revives v7;
    // an older sequence without anti-rollback authorization is refused.
    auth.state.sequence = 8n;
    await svc.transition(PROFILE, move('STAGED', V8), ACTOR);
    auth.state.sequence = 6n;
    await expect(
      svc.transition(
        PROFILE,
        move('STAGED', `sha256:${'6'.repeat(64)}`),
        ACTOR,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.RELEASE_ACTIVATION_ROLLBACK_DENIED,
    });
    expect(s.activations().map((a) => [a.manifest_digest, a.state])).toEqual([
      [V7, 'REVOKED'],
      [V8, 'STAGED'],
    ]);
  });
});
