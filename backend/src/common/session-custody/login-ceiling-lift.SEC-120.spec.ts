/**
 * SEC-120 / BP-IDENTITY-PASSWORD-001 / feature 05 FR-002.
 *
 * The unfamiliar-address ceiling folds mailbox +tags, so several accounts can
 * share one counter. Completing recovery of one of them must not reopen the
 * guessing budget of another. The helper's own SQL runs on PostgreSQL (PGlite
 * in a child process) over a seeded auth.users table.
 */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { prismaSqlDouble } from '../testing/prisma-sql.spec-helper';
import { liftUnfamiliarCeilingForUser } from './login-ceiling-lift.helper';
import { unfamiliarBudgetKey } from './login-budget.helper';
import { MemoryThrottlerStorage } from './login-chain.spec-helper';

const RUNNER = join(__dirname, 'login-ceiling-lift.pglite-runner.mjs');
const RECOVERED = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';

interface Account {
  id: string;
  email: string;
  deletedAt?: string;
}

/** The count left on the recovered account's ceiling after its lift. */
async function countAfterRecovery(users: Account[]): Promise<number[]> {
  const storage = new MemoryThrottlerStorage();
  const recovered = users.find((user) => user.id === RECOVERED);
  if (!recovered) throw new Error('fixture needs the recovered account');
  const key = unfamiliarBudgetKey(recovered.email);
  for (let i = 0; i < 3; i += 1) {
    await storage.increment(key, 43_200_000, 1_000_000, 43_200_000);
  }
  const db = prismaSqlDouble((sql) => {
    const out = execFileSync(process.execPath, [RUNNER], {
      input: JSON.stringify({ users, text: sql.text, values: sql.values }),
      encoding: 'utf8',
    });
    return JSON.parse(out) as unknown;
  });
  await liftUnfamiliarCeilingForUser(db, storage, RECOVERED);
  return [...storage.rows.entries()]
    .filter(([name]) => name.startsWith(`${key}|`))
    .map(([, row]) => row.count);
}

const account = (id: string, email: string): Account => ({ id, email });

describe('SEC-120 recovery never lifts a ceiling another account shares', () => {
  jest.setTimeout(60_000);

  it.each([
    ['a tagged sibling recovers', 'head+x@school.test', 'head@school.test'],
    ['the plain account recovers', 'head@school.test', 'head+x@school.test'],
    ['one tag recovers beside another', 'h+1@school.test', 'h+2@school.test'],
    ['the sibling differs in case', 'head@school.test', 'HEAD+y@School.test'],
    ['the sibling is full-width', 'head@school.test', 'ｈead+y@school.test'],
  ])('[SEC-120] keeps the ceiling when %s', async (_name, mine, theirs) => {
    await expect(
      countAfterRecovery([account(RECOVERED, mine), account(OTHER, theirs)]),
    ).resolves.toEqual([3]);
  });

  it.each(['head@school.test', 'head+x@school.test'])(
    '[SEC-120] still lifts for %s when no live account shares it',
    async (mine) => {
      await expect(
        countAfterRecovery([
          account(RECOVERED, mine),
          account(OTHER, 'head@other.test'),
          account('33333333-3333-4333-8333-333333333333', 'headx@school.test'),
          {
            ...account(
              '44444444-4444-4444-8444-444444444444',
              'head+old@school.test',
            ),
            deletedAt: '2026-01-01T00:00:00Z',
          },
        ]),
      ).resolves.toEqual([0]);
    },
  );
});
