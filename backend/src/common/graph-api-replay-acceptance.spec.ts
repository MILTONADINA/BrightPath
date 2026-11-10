import {
  cleanupVerdict,
  clientRetryVerdict,
  defaultClientPolicy,
  externalEffectBoundary,
  oldRequestAfterCleanup,
  REPLAY_SEMANTICS,
  retentionVerdict,
  timeoutAfterPossibleEffect,
  type ClientReplayBinding,
} from './graph-api-replay-policy-helper';
import { ReplayStoreModel } from './graph-api-replay-store-helper';

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}
const H = 3_600_000;

describe('BPB-API-REPLAY acceptance', () => {
  it('BP-BLUEPRINT-0391-AC-001 1000 seeded same-key races yield one effect and typed conflicts for differing payloads', () => {
    const r = rng(56);
    for (let i = 0; i < 1000; i++) {
      const store = new ReplayStoreModel();
      const n = 2 + Math.floor(r() * 5);
      const conflicts: string[] = [];
      for (let j = 0; j < n; j++) {
        const digest = r() < 0.3 ? 'other' : 'same';
        const out = store.run('t1', `k${i}`, digest);
        if (out.kind === 'CONFLICT') conflicts.push(out.code);
      }
      expect(store.effects).toBe(1);
      expect(store.auditFacts).toBe(1);
      conflicts.forEach((c) =>
        expect(c).toBe('API.REPLAY.KEY_REUSED_WITH_DIFFERENT_REQUEST'),
      );
      const other = new ReplayStoreModel();
      other.run('t1', 'k', 'd');
      expect(other.run('t2', 'k', 'd').kind).toBe('EXECUTED');
    }
  });

  it('BP-BLUEPRINT-0391-FRESH002-AC-001 kill before commit leaves no partial state and kill after commit returns the original result', () => {
    const a = new ReplayStoreModel();
    a.run('t', 'k', 'd', { killBeforeCommit: true });
    expect(a.rows.size).toBe(0);
    expect(a.effects + a.auditFacts).toBe(0);
    expect(a.run('t', 'k', 'd').kind).toBe('EXECUTED');
    const b = new ReplayStoreModel();
    b.run('t', 'k', 'd', { killAfterCommit: true });
    const retry = b.run('t', 'k', 'd');
    expect(retry).toEqual({ kind: 'REPLAYED', response: 'ok:d' });
    expect(b.effects).toBe(1);
    expect(b.auditFacts).toBe(1);
  });

  it('BP-BLUEPRINT-0391-FRESH002-AC-002 lost response then revocation admits only authenticated reconciliation and never a replacement initiation', () => {
    const base = {
      headroomReserved: true,
      auditFactDurable: true,
      actorActive: false,
      profileEnabled: true,
      intentReserved: true,
    };
    expect(
      externalEffectBoundary({
        ...base,
        mode: 'INITIATE',
        reconcileAuthorized: true,
      }),
    ).toMatchObject({ allow: false });
    expect(
      externalEffectBoundary({
        ...base,
        mode: 'RECONCILE',
        reconcileAuthorized: true,
      }),
    ).toEqual({ allow: true, action: 'RECONCILE' });
    expect(
      externalEffectBoundary({
        ...base,
        mode: 'RECONCILE',
        reconcileAuthorized: false,
      }),
    ).toMatchObject({ allow: false });
  });

  it('BP-BLUEPRINT-0391-FRESH002-AC-003 retention and restore are measured against the admitted replay window configuration', () => {
    const cfg = { maxReplayWindowMs: 24 * H };
    expect(retentionVerdict({}, 100 * H, new Date(0)).ok).toBe(false);
    const v = retentionVerdict(cfg, 36 * H, new Date(0));
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    const row = { state: 'COMPLETED' as const, retainUntil: v.retainUntil };
    expect(cleanupVerdict(cfg, row, new Date(24 * H)).allowed).toBe(false);
    expect(cleanupVerdict(cfg, row, new Date(36 * H)).allowed).toBe(false);
    expect(cleanupVerdict(cfg, row, new Date(36 * H + 1)).allowed).toBe(true);
    expect(oldRequestAfterCleanup(40 * H, cfg)).toBe('REFUSE_STALE');
  });

  it('BP-BLUEPRINT-0392-AC-001 no method-wide POST retry exists and each class follows its own policy', () => {
    const policies = REPLAY_SEMANTICS.map((s) => [s, defaultClientPolicy(s)]);
    expect(Object.fromEntries(policies)).toEqual({
      CREATE: 'AFTER_REFRESH',
      AGGREGATE_REPLACE: 'AFTER_REFRESH',
      APPEND: 'RECONCILE_BEFORE_RETRY',
      STATE_TRANSITION: 'RECONCILE_BEFORE_RETRY',
      FILE_TRANSFER: 'AFTER_DELAY',
      PROVIDER_EFFECT: 'RECONCILE_BEFORE_RETRY',
    });
    expect(defaultClientPolicy.length).toBe(1);
  });

  it('BP-BLUEPRINT-0393-AC-001 401 after commit and timeout before acknowledgement are resolved only per the generated policy', () => {
    const b: ClientReplayBinding = {
      principal: 'u',
      scope: 's',
      bodyDigest: 'd',
      operation: 'o',
      intentId: 'i',
      idempotencyKey: 'k',
      sessionGeneration: 1,
    };
    expect(clientRetryVerdict('AFTER_REFRESH', 'HTTP_401', b, b).action).toBe(
      'REPLAY',
    );
    expect(
      clientRetryVerdict('AFTER_REFRESH', 'HTTP_401', b, {
        ...b,
        principal: 'v',
      }).action,
    ).toBe('QUERY_ORIGINAL_INTENT');
    expect(
      clientRetryVerdict('RECONCILE_BEFORE_RETRY', 'TIMEOUT', b, b).action,
    ).toBe('QUERY_ORIGINAL_INTENT');
    expect(timeoutAfterPossibleEffect('i', 'o').status).not.toBe(502);
  });
});
