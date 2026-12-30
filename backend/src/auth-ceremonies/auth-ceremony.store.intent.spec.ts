/**
 * INV-SEC-165 / feature 05 FR-013: completing one of several live links.
 * An intent-bound attempt locks the account purpose, spends one attempt and
 * claims the artifact in ONE transaction; a sibling completion in progress is
 * a conflict, never a second winner. Pending work is resumed only from the
 * indeterminate state and only by the claiming intent.
 */
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AuthCeremonyStore } from './auth-ceremony.store';

type Answers = {
  target?: unknown[];
  attempt?: unknown[];
  claimTarget?: unknown[];
  claim?: unknown[];
  resume?: unknown[];
};

function build(answers: Answers = {}) {
  const statements: Array<{ kind: string; values: unknown[] }> = [];
  const answer = (sql: Prisma.Sql): unknown[] => {
    const text = sql.sql;
    const kind = text.includes('pg_advisory_xact_lock')
      ? 'lock'
      : text.includes('SELECT subject_user_id FROM')
        ? 'target'
        : text.includes('SELECT subject_user_id, purpose')
          ? 'claimTarget'
          : text.includes('AS candidate')
            ? 'claim'
            : text.includes("outcome = 'indeterminate'")
              ? 'resume'
              : 'attempt';
    statements.push({ kind, values: sql.values });
    if (kind === 'lock') return [];
    return answers[kind as keyof Answers] ?? [];
  };
  const transaction = jest.fn((work: (tx: unknown) => Promise<unknown>) =>
    work(db),
  );
  const db = {
    $queryRaw: (sql: Prisma.Sql) => Promise.resolve(answer(sql)),
    $transaction: transaction,
  };
  return {
    store: new AuthCeremonyStore(db as never),
    statements,
    kinds: () => statements.map((s) => s.kind),
    transaction,
  };
}

const INPUT = {
  tokenHash: 'hash-1',
  purpose: 'recovery' as never,
  origin: 'https://portal.example.test',
  attemptLimit: 5,
  intentId: 'intent-1',
};
const ROW = {
  id: 'ceremony-1',
  subject_user_id: 'user-1',
  claim_intent_id: null,
  claimed_at: null,
  outcome: 'pending',
  attempt_count: 1,
};

describe('AuthCeremonyStore intent-bound attempt (INV-SEC-165)', () => {
  it('locks the account purpose, spends one attempt and claims the artifact in one transaction', async () => {
    const t = build({
      target: [{ subject_user_id: 'user-1' }],
      attempt: [ROW],
      claimTarget: [{ subject_user_id: 'user-1', purpose: 'recovery' }],
      claim: [{ id: 'ceremony-1' }],
    });

    await expect(t.store.attempt(INPUT)).resolves.toEqual({
      ...ROW,
      claim_intent_id: 'intent-1',
      lease_expired: false,
    });

    expect(t.transaction).toHaveBeenCalledTimes(1);
    expect(t.kinds()).toEqual([
      'target',
      'lock',
      'attempt',
      'claimTarget',
      'lock',
      'claim',
    ]);
    expect(t.statements[1].values).toEqual(['auth-ceremony:user-1:recovery']);
    expect(t.statements[2].values).toEqual([
      'hash-1',
      'recovery',
      'https://portal.example.test',
      5,
    ]);
    // The claim is for this artifact and this intent, and spends no second attempt.
    expect(t.statements[5].values).toEqual(['intent-1', 0, 'ceremony-1']);
  });

  it('an unknown link is absent: nothing is locked, spent or claimed', async () => {
    const t = build({ target: [] });

    await expect(t.store.attempt(INPUT)).resolves.toBeNull();

    expect(t.kinds()).toEqual(['target']);
  });

  it('an expired, exhausted or swapped-origin link is absent and is never claimed', async () => {
    const t = build({ target: [{ subject_user_id: 'user-1' }], attempt: [] });

    await expect(t.store.attempt(INPUT)).resolves.toBeNull();

    expect(t.kinds()).toEqual(['target', 'lock', 'attempt']);
  });

  it('refuses with a conflict when a sibling completion holds the account purpose', async () => {
    const t = build({
      target: [{ subject_user_id: 'user-1' }],
      attempt: [ROW],
      claimTarget: [{ subject_user_id: 'user-1', purpose: 'recovery' }],
      claim: [],
    });

    const refusal = await t.store.attempt(INPUT).catch((e: unknown) => e);

    expect(refusal).toBeInstanceOf(DomainException);
    expect(refusal).toMatchObject({
      code: ErrorCode.AUTH_CEREMONY_CONFLICT,
      message: 'Another completion of this link is in progress.',
    });
  });

  it('refuses with a conflict when the artifact vanished between the attempt and the claim', async () => {
    const t = build({
      target: [{ subject_user_id: 'user-1' }],
      attempt: [ROW],
      claimTarget: [],
    });

    await expect(t.store.attempt(INPUT)).rejects.toMatchObject({
      code: ErrorCode.AUTH_CEREMONY_CONFLICT,
    });

    // No lock or claim statement runs for an artifact that no longer exists.
    expect(t.kinds()).toEqual(['target', 'lock', 'attempt', 'claimTarget']);
  });
});

describe('AuthCeremonyStore.claim and resume', () => {
  it('claim of an artifact that no longer exists is not a win and takes no lock', async () => {
    const t = build({ claimTarget: [] });

    await expect(t.store.claim('ceremony-1', 'intent-1')).resolves.toBe(false);

    expect(t.kinds()).toEqual(['claimTarget']);
  });

  it('resume re-enters only indeterminate work of the same intent and generation', async () => {
    const resumed = { ...ROW, outcome: 'pending', attempt_count: 3 };
    const t = build({ resume: [resumed] });

    await expect(t.store.resume('ceremony-1', 'intent-1', 2)).resolves.toBe(
      resumed,
    );

    expect(t.kinds()).toEqual(['resume']);
    expect(t.statements[0].values).toEqual(['ceremony-1', 'intent-1', 2]);
  });

  it('resume of work that is not indeterminate, or of another intent, returns nothing', async () => {
    const t = build({ resume: [] });

    await expect(
      t.store.resume('ceremony-1', 'intent-2', 2),
    ).resolves.toBeNull();
  });
});
