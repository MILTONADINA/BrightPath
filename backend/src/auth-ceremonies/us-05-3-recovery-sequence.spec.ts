import type { PrismaService } from '../prisma/prisma.service';
import type { AuthAbuseBudgetService } from './auth-abuse-budget.service';
import {
  APPROVED_ENV,
  MemoryBudgets,
  MemoryCeremonyStore,
  prismaDouble,
  SandboxProvider,
} from './auth-ceremonies.fixtures.spec-helper';
import { loadCeremonyConfig } from './ceremony-lifetimes.config';
import { RecoveryCompletionService } from './recovery-completion.service';
import { RecoveryService } from './recovery.service';

// US-05.3 independent test: request recovery for existing and non-existing
// contacts, replay and swap the link, race two recoveries and drop the
// response: identical responses, one coherent session transition, no transfer.

const CTX = { origin: 'https://portal.example', source: '198.51.100.9' };
const ALICE = '00000000-0000-4000-8000-0000000053a1';

describe('US-05.3 identity-opaque recovery sequence', () => {
  it('runs the sequence', async () => {
    // This sequence presents one link four times (swap, lost race, win,
    // replay); FR-013 counts every presentation as a verification, so the
    // window here admits exactly four and the fifth is proven refused below.
    const config = loadCeremonyConfig({
      ...APPROVED_ENV,
      AUTH_CEREMONY_VERIFICATION_LIMIT: '4',
    });
    const store = new MemoryCeremonyStore();
    const budgets = new MemoryBudgets() as unknown as AuthAbuseBudgetService;
    const provider = new SandboxProvider();
    const tokens: string[] = [];
    const { db } = prismaDouble({
      public_users: {
        findMany: async (q: { where: { email: { equals: string } } }) =>
          q.where.email.equals === 'alice@school.example'
            ? [{ id: ALICE }]
            : [],
      },
    });
    const prisma = db as unknown as PrismaService;
    const recovery = new RecoveryService(
      prisma,
      budgets,
      store.asStore(),
      config,
      {
        send: async (m) => {
          tokens.push(m.token);
          return true;
        },
      },
    );
    const completion = new RecoveryCompletionService(
      prisma,
      budgets,
      store.asStore(),
      config,
      provider,
    );

    const known = await recovery.request('alice@school.example', CTX);
    const unknown = await recovery.request('mallory@school.example', CTX);
    expect(known).toEqual(unknown);
    await new Promise((r) => setImmediate(r));
    const [token] = tokens;

    // Swap: completing from another origin is refused and spends nothing.
    await expect(
      completion.complete(
        'recovery',
        { token, new_password: 'a', intent_id: 'intent-swap-0001' },
        { ...CTX, origin: 'https://evil.example' },
      ),
    ).rejects.toBeDefined();

    // Race: a second holder claims first; this completion loses without effect.
    await store.claim(store.rows[0].id, 'intent-race-0001');
    await expect(
      completion.complete(
        'recovery',
        { token, new_password: 'b', intent_id: 'intent-mine-0001' },
        CTX,
      ),
    ).rejects.toBeDefined();
    expect(provider.passwords.size).toBe(0);

    // The winner received an ambiguous provider answer, not an active call.
    // Only that settled indeterminate state may retry; pending work conflicts.
    await store.settle(
      store.rows[0].id,
      'intent-race-0001',
      'indeterminate',
      undefined,
      store.rows[0].attempt_count,
    );
    // The winner's response is dropped; it replays with its own intent.
    const won = await completion.complete(
      'recovery',
      { token, new_password: 'c', intent_id: 'intent-race-0001' },
      CTX,
    );
    const replay = await completion.complete(
      'recovery',
      { token, new_password: 'c', intent_id: 'intent-race-0001' },
      CTX,
    );
    expect(replay).toEqual(won);
    expect([...provider.passwords.keys()]).toEqual([ALICE]);
    expect(
      store.events.filter((e) => e.kind === 'link.completed'),
    ).toHaveLength(1);

    // FR-013: a fifth presentation inside the window is refused by the budget.
    await expect(
      completion.complete(
        'recovery',
        { token, new_password: 'c', intent_id: 'intent-race-0001' },
        CTX,
      ),
    ).rejects.toMatchObject({ code: 'AUTH.CEREMONY.BUDGET_EXHAUSTED' });
  });
});
