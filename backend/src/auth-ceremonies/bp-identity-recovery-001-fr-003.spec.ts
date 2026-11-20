import type { PrismaService } from '../prisma/prisma.service';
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
import { loadCeremonyConfig } from './ceremony-lifetimes.config';
import type { CeremonyNotifier } from './identity-provider.adapter';
import { RecoveryCompletionService } from './recovery-completion.service';
import { RecoveryService } from './recovery.service';

// FR-003 / BP-IDENTITY-RECOVERY-001 through the real RecoveryService and
// RecoveryCompletionService; only the store, provider, notifier and DB are faked.

const CTX = { origin: 'https://portal.example', source: '203.0.113.7' };
const USER = '00000000-0000-4000-8000-000000000001';
const flush = () => new Promise((r) => setImmediate(r));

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
  return {
    recovery: new RecoveryService(prisma, b, store.asStore(), config, notifier),
    completion: new RecoveryCompletionService(
      prisma,
      b,
      store.asStore(),
      config,
      provider,
    ),
    store,
    provider,
    sent,
    queries,
  };
}

describe('BP-IDENTITY-RECOVERY-001 FR-003', () => {
  it('BP-IDENTITY-RECOVERY-001 FR-003: existing and non-existing accounts get indistinguishable responses and only a live account gets an artifact', async () => {
    const live = setup();
    const ghost = setup({ user: false });
    const a = await live.recovery.request('Staff@School.example', CTX);
    const b = await ghost.recovery.request('nobody@school.example', CTX);
    expect(a).toEqual(b);
    expect(live.store.rows).toHaveLength(1);
    expect(ghost.store.rows).toHaveLength(0);
  });

  it('BP-IDENTITY-RECOVERY-001 FR-003: a swapped origin, an expired link and a replay are all refused with the same generic code', async () => {
    const t = setup();
    await t.recovery.request('staff@school.example', CTX);
    await flush();
    const token = t.sent[0].token;
    const refused = { response: { code: ErrorCode.AUTH_CEREMONY_REFUSED } };
    await expect(
      t.completion.complete(
        'recovery',
        { token, new_password: 'x', intent_id: 'intent-swap-001' },
        { ...CTX, origin: 'https://evil.example' },
      ),
    ).rejects.toMatchObject(refused);
    await t.completion.complete(
      'recovery',
      { token, new_password: 'pw', intent_id: 'intent-rec-0001' },
      CTX,
    );
    await expect(
      t.completion.complete(
        'recovery',
        { token, new_password: 'pw', intent_id: 'intent-rec-0002' },
        CTX,
      ),
    ).rejects.toMatchObject(refused);
    const e = setup();
    await e.recovery.request('staff@school.example', CTX);
    await flush();
    e.store.now += 1801 * 1000;
    await expect(
      e.completion.complete(
        'recovery',
        {
          token: e.sent[0].token,
          new_password: 'pw',
          intent_id: 'intent-exp-001',
        },
        CTX,
      ),
    ).rejects.toMatchObject(refused);
    expect(e.provider.calls).toHaveLength(0);
  });

  it('BP-IDENTITY-RECOVERY-001 FR-003: completion rotates sessions once, audits once and keeps the password out of every event', async () => {
    const t = setup();
    await t.recovery.request('staff@school.example', CTX);
    await flush();
    const res = await t.completion.complete(
      'recovery',
      {
        token: t.sent[0].token,
        new_password: SECRET_CANARY,
        intent_id: 'intent-rec-0001',
      },
      CTX,
    );
    expect(res).toEqual({
      status: 'completed',
      reauthentication_required: true,
    });
    expect(t.queries.filter((q) => q.includes('bff_revoke_all'))).toHaveLength(
      1,
    );
    expect(t.provider.revoked).toEqual([USER]);
    expect(
      t.store.events.filter((e) => e.kind === 'link.completed'),
    ).toHaveLength(1);
    expect(JSON.stringify(t.store.events)).not.toContain(SECRET_CANARY);
  });

  it('BP-IDENTITY-RECOVERY-001 FR-003: competing recoveries and a lost response transfer nothing twice', async () => {
    const t = setup();
    await t.recovery.request('staff@school.example', CTX);
    await flush();
    const token = t.sent[0].token;
    await t.store.claim(t.store.rows[0].id, 'intent-other-01');
    await expect(
      t.completion.complete(
        'recovery',
        { token, new_password: 'pw', intent_id: 'intent-mine-001' },
        CTX,
      ),
    ).rejects.toMatchObject({ response: { code: expect.any(String) } });
    expect(t.provider.calls).toHaveLength(0);

    const r = setup();
    await r.recovery.request('staff@school.example', CTX);
    await flush();
    const input = {
      token: r.sent[0].token,
      new_password: 'pw',
      intent_id: 'intent-lost-001',
    };
    const first = await r.completion.complete('recovery', input, CTX);
    expect(await r.completion.complete('recovery', input, CTX)).toEqual(first);
    expect(
      r.provider.calls.filter((c) => c.startsWith('setPassword')),
    ).toHaveLength(1);
  });

  it('BP-IDENTITY-RECOVERY-001 FR-003: provider outage leaves the link indeterminate and the same intent finishes it; no session is revoked early', async () => {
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
    expect(t.provider.revoked).toHaveLength(0);
    t.provider.setPasswordOutcome = 'ok';
    await expect(
      t.completion.complete('recovery', input, CTX),
    ).resolves.toMatchObject({ status: 'completed' });
  });

  it('BP-IDENTITY-RECOVERY-001 FR-003: a failed notification neither fails the request nor authorizes recovery', async () => {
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
    expect(t.store.rows[0].outcome).toBe('pending');
    expect(t.provider.calls).toHaveLength(0);
  });
});
