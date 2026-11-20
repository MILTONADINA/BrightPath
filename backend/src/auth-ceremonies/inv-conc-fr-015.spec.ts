import type { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import type { AuthAbuseBudgetService } from './auth-abuse-budget.service';
import {
  APPROVED_ENV,
  MemoryBudgets,
  MemoryCeremonyStore,
  prismaDouble,
  SandboxProvider,
} from './auth-ceremonies.fixtures.spec-helper';
import { AuthCeremonyStore } from './auth-ceremony.store';
import {
  CEREMONY_EFFECT_CARDINALITY,
  claimEffect,
  effectDigest,
  type EffectKey,
} from './ceremony-effect.helper';
import { loadCeremonyConfig } from './ceremony-lifetimes.config';
import { RecoveryCompletionService } from './recovery-completion.service';
import { RecoveryService } from './recovery.service';

const ORIGIN = 'https://portal.example';
const CTX = { origin: ORIGIN, source: '203.0.113.7' };
const USER = '00000000-0000-4000-8000-000000000001';
const flush = () => new Promise((r) => setImmediate(r));

function recovery() {
  const config = loadCeremonyConfig(APPROVED_ENV);
  const store = new MemoryCeremonyStore();
  const provider = new SandboxProvider();
  const sent: Array<{ token: string }> = [];
  const { db } = prismaDouble({
    public_users: { findFirst: async () => ({ id: USER }) },
  });
  const prisma = db as unknown as PrismaService;
  const budgets = new MemoryBudgets() as unknown as AuthAbuseBudgetService;
  const notifier = {
    send: async (m: { token: string }) => (sent.push({ token: m.token }), true),
  };
  return {
    store,
    provider,
    sent,
    request: new RecoveryService(
      prisma,
      budgets,
      store.asStore(),
      config,
      notifier as never,
    ),
    completion: new RecoveryCompletionService(
      prisma,
      budgets,
      store.asStore(),
      config,
      provider,
    ),
  };
}

/** One durable ledger twin keyed by (operation, actor, scope, intent). */
function ledger() {
  const rows = new Map<string, { digest: string; result: string | null }>();
  return {
    rows,
    $queryRaw: async (sql: {
      strings?: readonly string[];
      values?: unknown[];
    }) => {
      const text = (sql.strings ?? []).join('?');
      const v = sql.values ?? [];
      const k = `${v[0]}|${v[1]}|${v[2]}|${v[3]}`;
      if (text.includes('INSERT')) {
        if (rows.has(k)) return [];
        rows.set(k, { digest: String(v[4]), result: null });
        return [{ id: 'e1' }];
      }
      const r = rows.get(k);
      return r ? [{ effect_digest: r.digest, result_ref: r.result }] : [];
    },
  };
}
const key: EffectKey = {
  operation: 'auth.identities.link',
  actorId: '00000000-0000-4000-8000-000000000015',
  scope: 'tenant-1',
  intentId: 'intent-015-0001',
  digest: effectDigest({ provider: 'oidc', providerSubject: 's1' }),
};

describe('INV-CONC-002 FR-015 NOT_PROVEN (fixer reported unproven): every mutating ceremony operation declares ZERO_OR_ONE effect cardinality', () => {
  it('INV-CONC-002 FR-015 NOT_PROVEN (fixer reported unproven): every catalogue operation is ZERO_OR_ONE and the first claim wins while a same-digest retry replays', async () => {
    expect(
      Object.values(CEREMONY_EFFECT_CARDINALITY).every(
        (c) => c === 'ZERO_OR_ONE',
      ),
    ).toBe(true);
    expect(Object.keys(CEREMONY_EFFECT_CARDINALITY)).toEqual(
      expect.arrayContaining([
        'auth.recovery.complete',
        'auth.mfa.remove',
        'applications.submit',
      ]),
    );
    const tx = ledger();
    await expect(claimEffect(tx as never, key)).resolves.toEqual({
      kind: 'first',
    });
    await expect(claimEffect(tx as never, key)).resolves.toMatchObject({
      kind: 'replay',
    });
    expect(tx.rows.size).toBe(1);
  });

  it('INV-CONC-002 FR-015 NOT_PROVEN (fixer reported unproven): the slot is bound to operation, actor and scope, so a different binding gets its own slot', async () => {
    const tx = ledger();
    await claimEffect(tx as never, key);
    for (const other of [
      { operation: 'auth.identities.unlink' as const },
      { actorId: '00000000-0000-4000-8000-000000000016' },
      { scope: 'tenant-2' },
    ]) {
      await expect(
        claimEffect(tx as never, { ...key, ...other }),
      ).resolves.toEqual({ kind: 'first' });
    }
    expect(tx.rows.size).toBe(4);
  });
});

describe('INV-CONC-008 FR-015 NOT_PROVEN (fixer reported unproven): a replay identity binds every effect-defining input', () => {
  it('INV-CONC-008 FR-015 NOT_PROVEN (fixer reported unproven): the same intent with a different effect digest is refused, not replayed', async () => {
    const tx = ledger();
    await claimEffect(tx as never, key);
    await expect(
      claimEffect(tx as never, {
        ...key,
        digest: effectDigest({ provider: 'oidc', providerSubject: 's2' }),
      }),
    ).rejects.toMatchObject({
      response: {
        code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      },
    });
  });

  it('INV-CONC-008 FR-015 NOT_PROVEN (fixer reported unproven): the effect digest ignores key order and undefined fields but changes with any value', () => {
    expect(effectDigest({ a: 1, b: [1, 2], c: undefined })).toBe(
      effectDigest({ b: [1, 2], a: 1 }),
    );
    expect(effectDigest({ a: 1 })).not.toBe(effectDigest({ a: 2 }));
    expect(effectDigest({ b: [1, 2] })).not.toBe(effectDigest({ b: [2, 1] }));
  });
});

describe('INV-CONC-023 FR-015 NOT_PROVEN (fixer reported unproven): one-use credential success replays only its exact operation; claims are compare-and-swap', () => {
  it('INV-CONC-023 FR-015 NOT_PROVEN (fixer reported unproven): a same-intent retry after a lost response replays the success once; another intent is refused', async () => {
    const t = recovery();
    await t.request.request('staff@school.example', CTX);
    await flush();
    const input = {
      token: t.sent[0].token,
      new_password: 'pw',
      intent_id: 'intent-lost-001',
    };
    const first = await t.completion.complete('recovery', input, CTX);
    await expect(
      t.completion.complete('recovery', input, CTX),
    ).resolves.toEqual(first);
    expect(
      t.provider.calls.filter((c) => c.startsWith('setPassword')),
    ).toHaveLength(1);
    await expect(
      t.completion.complete(
        'recovery',
        { ...input, intent_id: 'intent-other-001' },
        CTX,
      ),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.AUTH_CEREMONY_REFUSED },
    });
    expect(
      t.provider.calls.filter((c) => c.startsWith('setPassword')),
    ).toHaveLength(1);
  });

  it('INV-CONC-023 FR-015 NOT_PROVEN (fixer reported unproven): a competing completion that loses the claim never reaches the provider', async () => {
    const t = recovery();
    await t.request.request('staff@school.example', CTX);
    await flush();
    await t.store.claim(t.store.rows[0].id, 'intent-winner-01');
    await expect(
      t.completion.complete(
        'recovery',
        {
          token: t.sent[0].token,
          new_password: 'pw',
          intent_id: 'intent-loser-001',
        },
        CTX,
      ),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.AUTH_CEREMONY_REFUSED },
    });
    expect(t.provider.calls).toHaveLength(0);
  });

  it('INV-CONC-023 FR-015 NOT_PROVEN (fixer reported unproven): the claim statement is a single-winner CAS rechecking unclaimed, pending and unexpired state', async () => {
    const q = jest
      .fn()
      .mockResolvedValueOnce([{ id: 'c1' }])
      .mockResolvedValueOnce([]);
    const store = new AuthCeremonyStore({ $queryRaw: q } as never);
    await expect(store.claim('c1', 'i1')).resolves.toBe(true);
    await expect(store.claim('c1', 'i2')).resolves.toBe(false);
    expect((q.mock.calls[0][0] as { sql: string }).sql).toMatch(
      /claimed_at IS NULL AND outcome = 'pending'/,
    );
    await store.attempt({
      tokenHash: 'h',
      purpose: 'recovery' as never,
      origin: ORIGIN,
      attemptLimit: 3,
    });
    expect((q.mock.calls[2][0] as { sql: string }).sql).toMatch(
      /expires_at > clock_timestamp\(\)/,
    );
  });

  it('INV-CONC-023 FR-015 NOT_PROVEN (fixer reported unproven): an ambiguous provider outage keeps the link indeterminate and only the same intent finishes it', async () => {
    const t = recovery();
    await t.request.request('staff@school.example', CTX);
    await flush();
    const input = {
      token: t.sent[0].token,
      new_password: 'pw',
      intent_id: 'intent-out-001',
    };
    t.provider.setPasswordOutcome = 'unavailable';
    await expect(
      t.completion.complete('recovery', input, CTX),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.AUTH_CEREMONY_UNAVAILABLE },
    });
    expect(t.store.rows[0].outcome).toBe('indeterminate');
    t.provider.setPasswordOutcome = 'ok';
    await expect(
      t.completion.complete(
        'recovery',
        { ...input, intent_id: 'intent-other-002' },
        CTX,
      ),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.AUTH_CEREMONY_REFUSED },
    });
    await expect(
      t.completion.complete('recovery', input, CTX),
    ).resolves.toMatchObject({ status: 'completed' });
  });
});
