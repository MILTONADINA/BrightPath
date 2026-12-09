import { ConflictException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import {
  APPROVED_ENV,
  MemoryBudgets,
  MemoryCeremonyStore,
  SandboxProvider,
  prismaDouble,
} from './auth-ceremonies.fixtures.spec-helper';
import { ceremonyStoreSqlDouble } from './auth-ceremonies.fixtures.spec-helper';
import {
  CEREMONY_EFFECT_CARDINALITY,
  claimEffect,
  effectDigest,
  type EffectKey,
} from './ceremony-effect.helper';
import { loadCeremonyConfig } from './ceremony-lifetimes.config';
import { RecoveryCompletionService } from './recovery-completion.service';
import { RecoveryService } from './recovery.service';
import { finishPasskeyRegistration } from '../auth/passkey-registration.helper';
import {
  bytesBase64Url,
  passkeyOperationDigest,
} from '../auth/passkey-crypto.helper';
import {
  CHALLENGE,
  RP,
  fixture,
  registrationInput,
} from '../../test/support/passkey-authenticator-fixture';

const ORIGIN = 'https://portal.example';
const CTX = { origin: ORIGIN, source: '203.0.113.7' };
const USER = '00000000-0000-4000-8000-000000000001';
const TENANT = '20000000-0000-4000-8000-000000000002';
// A second, distinct WebAuthn credential id (test fixture, built at runtime).
const OTHER_CREDENTIAL = 'other-credential-'.padEnd(32, 'x');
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
    public_users: { findMany: async () => [{ id: USER }] },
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
 * The committed passkey ceremony row plus the receipt fields
 * `finishPasskeyRegistration` writes while it consumes the challenge.
 */
type CeremonyRow = {
  id: string;
  kind: 'registration';
  state: 'pending' | 'complete';
  user_id: string;
  tenant_id: string;
  challenge: string;
  expires_at: Date;
  user_handle: string;
  credential_name: string;
  operation_digest: string | null;
  credential_id: string | null;
};

type RawSql = { sql: string; values: unknown[] };

async function passkeyHarness() {
  const authenticator = await fixture();
  const registration = registrationInput(
    authenticator.credentialId,
    authenticator.rpHash,
    authenticator.publicKey,
  );
  const row: CeremonyRow = {
    id: registration.ceremonyId,
    kind: 'registration',
    state: 'pending',
    user_id: USER,
    tenant_id: TENANT,
    challenge: CHALLENGE,
    expires_at: new Date(Date.now() + 60_000),
    user_handle: bytesBase64Url(new Uint8Array(32).fill(7)),
    credential_name: 'Laptop',
    operation_digest: null,
    credential_id: null,
  };
  const raw: RawSql[] = [];
  let isolation: unknown;
  const prisma = {
    webauthn_ceremonies: {
      findFirst: jest.fn(async () => ({ ...row })),
      update: jest.fn(async ({ data }: { data: Partial<CeremonyRow> }) => {
        Object.assign(row, data);
        return row;
      }),
    },
    webauthn_credentials: {
      findFirst: jest.fn(
        async ({ where }: { where: { credential_id: string } }) =>
          row.credential_id === where.credential_id
            ? {
                credential_id: row.credential_id,
                user_id: USER,
                tenant_id: TENANT,
              }
            : null,
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        ...data,
      })),
    },
    $queryRaw: jest.fn(async (sql: RawSql) => {
      raw.push(sql);
      return [{ ...row }];
    }),
    $transaction: jest.fn(
      async (
        work: (tx: unknown) => Promise<unknown>,
        options?: unknown,
      ): Promise<unknown> => {
        isolation = options;
        return work(prisma);
      },
    ),
  };
  const register = (input = registration) =>
    finishPasskeyRegistration({
      prisma: prisma as never,
      actor: { userId: USER, tenantId: TENANT },
      input,
      rp: RP as never,
    });
  return {
    registration,
    row,
    raw,
    prisma,
    register,
    isolationOf: () => isolation,
  };
}

/**
 * features/feature-05 FR-015 (INV-CONC-002, INV-CONC-008, INV-CONC-022,
 * INV-CONC-023) over the real effect ledger, ceremony store, recovery
 * completion service and passkey registration helper. Only Prisma and the
 * provider adapter are faked.
 */
describe('feature 05 FR-015 row proof', () => {
  it('INV-CONC-002 INV-CONC-008 INV-CONC-022 INV-CONC-023 FR-015: every ceremony mutation declares ZERO_OR_ONE bound to operation, actor, scope, intent and effect digest, the claim is a single-winner compare-and-swap taken before the effect, a one-use completion replays only its exact intent, and a passkey enrolment receipt binds owner, tenant, challenge and credential so an identical retry recovers while a changed retry is refused', async () => {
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
    const store = ceremonyStoreSqlDouble(q);
    await expect(store.claim('c1', 'i1')).resolves.toBe(true);
    await expect(store.claim('c1', 'i2')).resolves.toBe(false);
    expect((q.mock.calls[0][0] as { sql: string }).sql).toMatch(
      /outcome = 'pending'\s+AND \(claimed_at IS NULL OR claimed_at \+ interval '30 seconds' <= clock_timestamp\(\)\)/,
    );

    const t = recovery();
    // INV-CONC-002: the win is durable before the effect it guards. Capture the
    // artifact state the provider call observes; it must already be claimed.
    const setPassword = t.provider.setPassword.bind(t.provider);
    let claimSeenByProvider: string | null = null;
    t.provider.setPassword = async (
      subject: string,
      password: string,
      signal: AbortSignal,
    ) => {
      claimSeenByProvider = t.store.rows[0].claim_intent_id ?? null;
      return setPassword(subject, password, signal);
    };
    await t.request.request('staff@school.example', CTX);
    await flush();
    const input = {
      token: t.sent[0].token,
      new_password: 'password-value',
      intent_id: 'intent-lost-001',
    };
    const first = await t.completion.complete('recovery', input, CTX);
    expect(claimSeenByProvider).toBe('intent-lost-001');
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

    // INV-CONC-022: the passkey enrolment receipt. The ceremony row IS the
    // durable receipt: it is locked and consumed in one serializable
    // transaction that inserts the credential and stamps the binding.
    const h = await passkeyHarness();
    const committed = await h.register();
    expect(committed).toEqual({
      success: true,
      credentialId: h.registration.credentialId,
    });
    expect(h.row).toMatchObject({
      state: 'complete',
      operation_digest: passkeyOperationDigest('registration', h.registration),
      credential_id: h.registration.credentialId,
      user_id: USER,
      tenant_id: TENANT,
      challenge: CHALLENGE,
    });
    // The receipt outlives the 5-minute ceremony, so a response lost after
    // commit can still be reconciled.
    expect(h.row.expires_at.getTime()).toBeGreaterThan(
      Date.now() + 23 * 60 * 60_000,
    );
    expect(h.isolationOf()).toEqual({ isolationLevel: 'Serializable' });
    expect(h.prisma.webauthn_credentials.create).toHaveBeenCalledTimes(1);
    const lock = h.raw[0];
    expect(lock.sql).toMatch(/FOR UPDATE/);
    expect(lock.sql).toMatch(/user_id = /);
    expect(lock.sql).toMatch(/tenant_id IS NOT DISTINCT FROM/);
    expect(lock.values).toEqual(
      expect.arrayContaining([h.registration.ceremonyId, USER, TENANT]),
    );

    // Identical retry after an ambiguous response reconciles the authoritative
    // credential and returns the committed result without a second insert.
    await expect(h.register()).resolves.toEqual({
      success: true,
      credentialId: h.registration.credentialId,
      recovered: true,
    });
    expect(h.prisma.webauthn_credentials.create).toHaveBeenCalledTimes(1);

    // A changed retry (another credential, so another operation digest) never
    // inherits that receipt.
    await expect(
      h.register({ ...h.registration, credentialId: OTHER_CREDENTIAL }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(h.prisma.webauthn_credentials.create).toHaveBeenCalledTimes(1);
  });
});
