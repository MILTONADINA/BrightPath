import { asPrisma } from '../common/testing/in-memory-where';
import { AuthAbuseBudgetService } from './auth-abuse-budget.service';
import {
  APPROVED_ENV,
  MemoryCeremonyStore,
  SandboxProvider,
} from './auth-ceremonies.fixtures.spec-helper';
import { keyedHash } from './ceremony-hash.helper';
import {
  loadCeremonyConfig,
  type CeremonyPurpose,
} from './ceremony-lifetimes.config';
import { RecoveryCompletionService } from './recovery-completion.service';
import { ErrorCode } from '../common/errors/error-codes';

const USER = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const CTX = { origin: 'https://portal.example', source: '203.0.113.7' };

function latch() {
  let open = () => {};
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { promise, open };
}

function fixture(purpose: CeremonyPurpose) {
  const config = loadCeremonyConfig(APPROVED_ENV);
  if (!config.ok) throw new Error('Synthetic ceremony config is invalid');
  const store = new MemoryCeremonyStore();
  const provider = new SandboxProvider();
  const entered = latch();
  const finish = latch();
  const setPassword = jest
    .spyOn(provider, 'setPassword')
    .mockImplementationOnce(async () => {
      entered.open();
      await finish.promise;
      return { kind: 'ok', value: undefined };
    });
  const db = asPrisma({
    $queryRaw: jest.fn(() => Promise.resolve([])),
    $transaction: (fn: (tx: object) => Promise<unknown>) => fn(db),
  });
  const budgets = new AuthAbuseBudgetService(db);
  // Budget admission is independent of account-purpose completion exclusivity.
  jest.spyOn(budgets, 'charge').mockResolvedValue(true);
  const service = new RecoveryCompletionService(
    db,
    budgets,
    store.asStore(),
    config,
    provider,
  );
  const issue = (token: string, userId = USER) =>
    store.issue({
      purpose,
      subjectUserId: userId,
      tokenHash: keyedHash(config.config.hashKey, `ceremony:${purpose}`, token),
      origin: CTX.origin,
      ttlSeconds: 1800,
    });
  const complete = (token: string, intent = `intent-${token}`) =>
    service.complete(
      purpose,
      { token, intent_id: intent, new_password: 'Synthetic-unit-password-1!' },
      CTX,
    );
  return { store, setPassword, entered, finish, issue, complete };
}

// PR 867 / ac5eca912d / INV-SEC-165 sibling: the older auth_ceremonies
// completion service still claims only one artifact, not its account+purpose.
// Existing module store/provider doubles are used; no provider or DB is called.
describe('B68-C2 legacy recovery/setup completion excludes an active sibling', () => {
  it('a stalled native reservation cannot start provider work beyond its lease safety margin', async () => {
    jest.useFakeTimers();
    const f = fixture('recovery');
    f.finish.open();
    const attempt = f.store.attempt.bind(f.store);
    jest.spyOn(f.store, 'attempt').mockImplementation(async (input) => {
      const row = await attempt(input);
      await jest.advanceTimersByTimeAsync(20_000);
      return row;
    });
    try {
      await f.issue('stalled');
      await expect(f.complete('stalled')).rejects.toMatchObject({
        code: 'AUTH.CEREMONY.UNAVAILABLE',
      });
      expect(f.setPassword).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it('native credential work is aborted at 10 seconds, before the 30 second lease expires', async () => {
    jest.useFakeTimers();
    const f = fixture('recovery');
    let signal: AbortSignal | undefined;
    f.setPassword
      .mockReset()
      .mockImplementation((_subject, _password, abort) => {
        signal = abort;
        f.entered.open();
        return new Promise((resolve) => {
          abort?.addEventListener(
            'abort',
            () => resolve({ kind: 'unavailable' }),
            { once: true },
          );
        });
      });
    try {
      await f.issue('timeout');
      const completion = f.complete('timeout').catch((error: unknown) => error);
      await f.entered.promise;
      expect(signal).toBeInstanceOf(AbortSignal);
      await jest.advanceTimersByTimeAsync(9_999);
      expect(signal?.aborted).toBe(false);
      await jest.advanceTimersByTimeAsync(1);
      expect(signal?.aborted).toBe(true);
      expect(await completion).toMatchObject({
        code: 'AUTH.CEREMONY.UNAVAILABLE',
      });
      expect(f.store.rows[0].outcome).toBe('indeterminate');
      expect(f.setPassword).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it.each<CeremonyPurpose>(['recovery', 'setup'])(
    'B68-C2 refuses a new %s link while the earlier link is inside the provider',
    async (purpose) => {
      const f = fixture(purpose);
      await f.issue('first');
      const first = f.complete('first');
      try {
        await f.entered.promise;
        // Issuance leaves a claimed pending artifact alone. This is a
        // reachable two-link state, not two arbitrarily injected live rows.
        await f.issue('sibling');
        expect(f.store.rows).toHaveLength(2);
        expect(f.store.rows[0].claim_intent_id).not.toBeNull();
        const sibling = await f.complete('sibling').then(
          () => 'completed',
          () => 'refused',
        );
        expect({
          sibling,
          providerCalls: f.setPassword.mock.calls.length,
        }).toEqual({
          sibling: 'refused',
          providerCalls: 1,
        });
      } finally {
        f.finish.open();
        await first;
      }
    },
  );

  it('control: another account can complete while the first account is active', async () => {
    const f = fixture('recovery');
    await f.issue('first');
    const first = f.complete('first');
    try {
      await f.entered.promise;
      await f.issue('other-account', OTHER);
      await expect(f.complete('other-account')).resolves.toMatchObject({
        status: 'completed',
      });
      expect(f.setPassword).toHaveBeenCalledTimes(2);
      expect(f.setPassword.mock.calls.map(([subject]) => subject)).toEqual([
        USER,
        OTHER,
      ]);
    } finally {
      f.finish.open();
      await first;
    }
  });

  it('same-intent overlap refuses before a second provider call', async () => {
    const f = fixture('recovery');
    await f.issue('first');
    const first = f.complete('first');
    try {
      await f.entered.promise;
      const retry = await f.complete('first').then(
        () => 'completed',
        () => 'refused',
      );
      expect(retry).toBe('refused');
      expect(f.setPassword).toHaveBeenCalledTimes(1);
    } finally {
      f.finish.open();
      await first;
    }
  });

  it('control: another intent on the same artifact is already refused', async () => {
    const f = fixture('recovery');
    await f.issue('first');
    const first = f.complete('first');
    try {
      await f.entered.promise;
      await expect(f.complete('first', 'another-intent')).rejects.toMatchObject(
        {
          response: { code: ErrorCode.AUTH_CEREMONY_REFUSED },
        },
      );
      expect(f.setPassword).toHaveBeenCalledTimes(1);
    } finally {
      f.finish.open();
      await first;
    }
  });

  it('control: exact-intent replay after completion does not call the provider again', async () => {
    const f = fixture('recovery');
    await f.issue('first');
    f.finish.open();
    await f.complete('first');
    await expect(f.complete('first')).resolves.toMatchObject({
      status: 'completed',
    });
    expect(f.setPassword).toHaveBeenCalledTimes(1);
  });
});
