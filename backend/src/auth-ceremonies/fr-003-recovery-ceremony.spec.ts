import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { AuthAbuseBudgetService } from './auth-abuse-budget.service';
import {
  APPROVED_ENV,
  MemoryBudgets,
  MemoryCeremonyStore,
  prismaDouble,
  SandboxProvider,
  SECRET_CANARY,
} from './auth-ceremonies.fixtures.spec-helper';
import { keyedHash } from './ceremony-hash.helper';
import { loadCeremonyConfig } from './ceremony-lifetimes.config';
import type { CeremonyNotifier } from './identity-provider.adapter';
import { RecoveryCompletionService } from './recovery-completion.service';
import { RecoveryService } from './recovery.service';

// FR-003 (BP-IDENTITY-RECOVERY-001): identity-opaque, single-use, origin-bound
// recovery mediated by NestJS; completion reconciles session revocation and
// audit once; a failed notification never fails or authorizes recovery.

const ORIGIN = 'https://portal.example';
const CTX = { origin: ORIGIN, source: '203.0.113.7' };
const USER = '00000000-0000-4000-8000-000000000001';

function setup(opts: { user?: boolean; notifier?: CeremonyNotifier } = {}) {
  const config = loadCeremonyConfig(APPROVED_ENV);
  const store = new MemoryCeremonyStore();
  const budgets = new MemoryBudgets();
  const provider = new SandboxProvider();
  const sent: Array<{ token: string; mailbox: string }> = [];
  const notifier: CeremonyNotifier = opts.notifier ?? {
    send: async (m) => {
      sent.push({ token: m.token, mailbox: m.mailbox });
      return true;
    },
  };
  const { db, queries } = prismaDouble({
    public_users: {
      findFirst: async () => (opts.user === false ? null : { id: USER }),
    },
  });
  const prisma = db as unknown as PrismaService;
  const b = budgets as unknown as AuthAbuseBudgetService;
  const recovery = new RecoveryService(
    prisma,
    b,
    store.asStore(),
    config,
    notifier,
  );
  const completion = new RecoveryCompletionService(
    prisma,
    b,
    store.asStore(),
    config,
    provider,
  );
  return { recovery, completion, store, provider, sent, queries, config };
}

const flush = () => new Promise((r) => setImmediate(r));

describe('FR-003 recovery ceremony', () => {
  it('answers existing and non-existing mailboxes identically and issues only for a live account', async () => {
    const live = setup();
    const ghost = setup({ user: false });
    const a = await live.recovery.request('Staff@School.example', CTX);
    const b = await ghost.recovery.request('nobody@school.example', CTX);
    expect(a).toEqual(b);
    expect(a).toEqual({ accepted: true });
    expect(live.store.rows).toHaveLength(1);
    expect(ghost.store.rows).toHaveLength(0);
  });

  it('stores only a keyed token hash, never the token or mailbox', async () => {
    const t = setup();
    await t.recovery.request('staff@school.example', CTX);
    await flush();
    const row = t.store.rows[0];
    expect(row.token_hash).not.toContain(t.sent[0].token);
    expect(JSON.stringify(t.store.rows)).not.toContain('staff@school.example');
    expect(JSON.stringify(t.store.events)).not.toContain(t.sent[0].token);
  });

  it('completes once, ends every session and records one audit fact', async () => {
    const t = setup();
    await t.recovery.request('staff@school.example', CTX);
    await flush();
    const token = t.sent[0].token;
    const res = await t.completion.complete(
      'recovery',
      { token, new_password: SECRET_CANARY, intent_id: 'intent-rec-0001' },
      CTX,
    );
    expect(res).toEqual({
      status: 'completed',
      reauthentication_required: true,
    });
    expect(t.queries.some((q) => q.includes('bff_revoke_all'))).toBe(true);
    expect(t.provider.revoked).toEqual([USER]);
    expect(
      t.store.events.filter((e) => e.kind === 'link.completed'),
    ).toHaveLength(1);
    expect(JSON.stringify(t.store.events)).not.toContain(SECRET_CANARY);
  });

  it('refuses a replayed link under another intent and a swapped origin', async () => {
    const t = setup();
    await t.recovery.request('staff@school.example', CTX);
    await flush();
    const token = t.sent[0].token;
    await expect(
      t.completion.complete(
        'recovery',
        { token, new_password: 'x', intent_id: 'intent-swap-001' },
        { ...CTX, origin: 'https://evil.example' },
      ),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.AUTH_CEREMONY_REFUSED },
    });
    await t.completion.complete(
      'recovery',
      { token, new_password: 'pw', intent_id: 'intent-rec-0001' },
      CTX,
    );
    await expect(
      t.completion.complete(
        'recovery',
        { token, new_password: 'pw2', intent_id: 'intent-rec-0002' },
        CTX,
      ),
    ).rejects.toBeInstanceOf(DomainException);
  });

  it('replays the exact operation for the same intent after a lost response', async () => {
    const t = setup();
    await t.recovery.request('staff@school.example', CTX);
    await flush();
    const input = {
      token: t.sent[0].token,
      new_password: 'pw',
      intent_id: 'intent-lost-001',
    };
    const first = await t.completion.complete('recovery', input, CTX);
    const again = await t.completion.complete('recovery', input, CTX);
    expect(again).toEqual(first);
    expect(
      t.provider.calls.filter((c) => c.startsWith('setPassword')),
    ).toHaveLength(1);
  });

  it('refuses an expired link with the same generic refusal', async () => {
    const t = setup();
    await t.recovery.request('staff@school.example', CTX);
    await flush();
    t.store.now += 1801 * 1000;
    await expect(
      t.completion.complete(
        'recovery',
        {
          token: t.sent[0].token,
          new_password: 'pw',
          intent_id: 'intent-exp-001',
        },
        CTX,
      ),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.AUTH_CEREMONY_REFUSED },
    });
  });

  it('lets only one of two competing completions claim the link', async () => {
    const t = setup();
    await t.recovery.request('staff@school.example', CTX);
    await flush();
    const token = t.sent[0].token;
    const row = t.store.rows[0];
    await t.store.claim(row.id, 'intent-other-01');
    await expect(
      t.completion.complete(
        'recovery',
        { token, new_password: 'pw', intent_id: 'intent-mine-001' },
        CTX,
      ),
    ).rejects.toBeInstanceOf(DomainException);
    expect(t.provider.calls).toHaveLength(0);
  });

  it('keeps the link indeterminate on provider outage and finishes on same-intent retry', async () => {
    const t = setup();
    await t.recovery.request('staff@school.example', CTX);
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
      t.completion.complete('recovery', input, CTX),
    ).resolves.toMatchObject({ status: 'completed' });
  });

  it('does not fail the request when the notification fails', async () => {
    const t = setup({
      notifier: {
        send: async () => {
          throw new Error('mail down');
        },
      },
    });
    await expect(
      t.recovery.request('staff@school.example', CTX),
    ).resolves.toEqual({ accepted: true });
    await flush();
    expect(t.store.rows).toHaveLength(1);
  });

  it('supersedes an earlier link when a new one is issued', async () => {
    const t = setup();
    await t.recovery.request('staff@school.example', CTX);
    await t.recovery.request('staff@school.example', CTX);
    await flush();
    expect(t.store.rows.map((r) => r.outcome)).toEqual([
      'superseded',
      'pending',
    ]);
    const hash = keyedHash(
      (t.config as { ok: true; config: { hashKey: Buffer } }).config.hashKey,
      'ceremony:recovery',
      t.sent[0].token,
    );
    expect(t.store.rows[0].token_hash).toBe(hash);
  });
});

describe('FR-003 completion edge outcomes', () => {
  async function issued() {
    const t = setup();
    await t.recovery.request('staff@school.example', CTX);
    await flush();
    return { t, token: t.sent[0].token };
  }

  it('reports a conflict, without touching the provider, when the claim CAS is lost after the attempt', async () => {
    const { t, token } = await issued();
    t.store.claim = async () => false;
    await expect(
      t.completion.complete(
        'recovery',
        { token, new_password: 'pw', intent_id: 'intent-race-001' },
        CTX,
      ),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.AUTH_CEREMONY_CONFLICT },
    });
    expect(t.provider.calls).toHaveLength(0);
  });

  it('refuses a replay of a link that was superseded after the claim', async () => {
    const { t, token } = await issued();
    t.store.rows[0].claim_intent_id = 'intent-same-001';
    t.store.rows[0].outcome = 'superseded';
    await expect(
      t.completion.complete(
        'recovery',
        { token, new_password: 'pw', intent_id: 'intent-same-001' },
        CTX,
      ),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.AUTH_CEREMONY_REFUSED },
    });
    expect(t.provider.calls).toHaveLength(0);
  });

  it('releases the claim and records a policy rejection when the password is rejected', async () => {
    const { t, token } = await issued();
    t.provider.setPasswordOutcome = 'rejected';
    await expect(
      t.completion.complete(
        'recovery',
        { token, new_password: 'weak', intent_id: 'intent-weak-001' },
        CTX,
      ),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.AUTH_CEREMONY_REFUSED },
    });
    expect(
      t.store.events.filter((e) => e.kind === 'link.policy_rejected'),
    ).toHaveLength(1);
    expect(t.store.rows[0].claim_intent_id).toBeNull();
    expect(t.provider.revoked).toHaveLength(0);
  });

  it('refuses without revoking sessions when the artifact can no longer be settled', async () => {
    const { t, token } = await issued();
    t.store.settle = async () => false;
    await expect(
      t.completion.complete(
        'recovery',
        { token, new_password: 'pw', intent_id: 'intent-settle-01' },
        CTX,
      ),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.AUTH_CEREMONY_REFUSED },
    });
    expect(t.queries.some((q) => q.includes('bff_revoke_all'))).toBe(false);
    expect(t.provider.revoked).toHaveLength(0);
  });

  it('completes but flags provider session revocation as pending when the provider is down', async () => {
    const { t, token } = await issued();
    t.provider.revokeOutcome = 'unavailable';
    await expect(
      t.completion.complete(
        'recovery',
        { token, new_password: 'pw', intent_id: 'intent-rev-0001' },
        CTX,
      ),
    ).resolves.toMatchObject({ status: 'completed' });
    expect(t.store.events.map((e) => e.kind)).toContain(
      'link.provider_revocation_pending',
    );
  });
});
