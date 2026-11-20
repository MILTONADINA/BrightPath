import { ErrorCode } from '../common/errors/error-codes';
import {
  APPROVED_ENV,
  MemoryBudgets,
  MemoryCeremonyStore,
  SandboxProvider,
  prismaDouble,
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
      const k = `${String(v[0])}|${String(v[1])}|${String(v[2])}|${String(v[3])}`;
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
  operation: 'auth.recovery.complete',
  actorId: '00000000-0000-4000-8000-000000000015',
  scope: 'tenant-1',
  intentId: 'intent-015-0001',
  digest: effectDigest({ token: 'hashed', password: 'secret' }),
};

function recovery() {
  const config = loadCeremonyConfig(APPROVED_ENV);
  const store = new MemoryCeremonyStore();
  const provider = new SandboxProvider();
  const sent: Array<{ token: string }> = [];
  const { db } = prismaDouble({
    public_users: { findFirst: async () => ({ id: USER }) },
  });
  const prisma = db as never;
  const budgets = new MemoryBudgets() as never;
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

/**
 * features/feature-05 FR-015 (INV-CONC-002, INV-CONC-008, INV-CONC-022,
 * INV-CONC-023) over the real effect ledger, ceremony store and recovery
 * completion service. Only Prisma and the provider adapter are faked.
 */
describe('feature 05 FR-015 row proof', () => {
  it('INV-CONC-023 FR-015 NOT_PROVEN (no backend receipt exists for a security-enrolment acknowledgement: TOTP enrolment is provider-owned with no durable receipt row and the passkey registration receipt lives in the disabled webauthn-verify edge function, so whether enrolment must be receipt-backed is undecided in this layer): every ceremony mutation declares ZERO_OR_ONE bound to operation, actor, scope, intent and digest, the claim is single-winner compare-and-swap, and a one-use completion replays only its exact intent', async () => {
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
    // The same intent with a different effect digest is a conflict, not a replay.
    await expect(
      claimEffect(tx as never, {
        ...key,
        digest: effectDigest({ token: 'hashed', password: 'changed' }),
      }),
    ).rejects.toMatchObject({
      response: {
        code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      },
    });
    // A different actor or scope is a different slot.
    await expect(
      claimEffect(tx as never, { ...key, actorId: 'actor-other-0001' }),
    ).resolves.toEqual({ kind: 'first' });
    expect(tx.rows.size).toBe(2);

    // The ceremony claim is a single-winner CAS rechecking unclaimed/pending.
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

    const t = recovery();
    await t.request.request('staff@school.example', CTX);
    await flush();
    const input = {
      token: t.sent[0].token,
      new_password: 'password-value',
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
});
