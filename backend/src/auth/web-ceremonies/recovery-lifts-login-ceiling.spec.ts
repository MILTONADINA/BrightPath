/**
 * INV-SEC-123: completing a PASSWORD recovery lifts the account-wide sign-in
 * ceiling for unfamiliar addresses (a failure there never changes the
 * recovery); a setup link, a refused link and a replay do not.
 */
import { RecoveryCeremony } from './recovery-ceremony.helper';
import { MemoryThrottlerStorage } from '../../common/session-custody/login-chain.spec-helper';
import {
  liftUnfamiliarCeiling,
  liftUnfamiliarCeilingForUser,
} from '../../common/session-custody/login-ceiling-lift.helper';
import { unfamiliarBudgetKey } from '../../common/session-custody/login-budget.helper';

const USER = '22222222-2222-4222-8222-222222222222';
const ORIGIN = 'https://portal.example.test';
const TOKEN = 'A'.repeat(43);
const INTENT = '33333333-3333-4333-8333-333333333333';
const PASSWORD = 'Correct-Horse-Battery-9!';

function ceremony(afterRecovery: jest.Mock, outcome = 'CLAIMED') {
  const links = {
    claim: jest
      .fn()
      .mockResolvedValue({ outcome, linkId: 'l1', userId: USER, reason: 'x' }),
    failClaim: jest.fn(),
    complete: jest.fn().mockResolvedValue(true),
  };
  return new RecoveryCeremony({
    db: { $queryRaw: jest.fn() } as never,
    links: links as never,
    provider: { setPassword: jest.fn().mockResolvedValue(undefined) } as never,
    sessions: { revokeAll: jest.fn().mockResolvedValue(undefined) } as never,
    revokeBearerSessions: jest.fn().mockResolvedValue({}),
    revokeProviderSessions: jest.fn().mockResolvedValue(0),
    reconcileProviderSessions: jest.fn().mockResolvedValue(0),
    signals: { emit: jest.fn() },
    afterRecovery,
    origin: ORIGIN,
    now: () => 1_800_000_000_000,
  });
}

describe('INV-SEC-123: recovery completion lifts the unfamiliar-address ceiling', () => {
  it('lifts after a completed password recovery, and a failing lift never fails the recovery', async () => {
    const lift = jest.fn().mockResolvedValue(undefined);
    await ceremony(lift).complete(
      'PASSWORD_RECOVERY',
      TOKEN,
      PASSWORD,
      INTENT,
      ORIGIN,
    );
    expect(lift).toHaveBeenCalledWith(USER);
    const broken = jest.fn().mockRejectedValue(new Error('db down'));
    await expect(
      ceremony(broken).complete(
        'PASSWORD_RECOVERY',
        TOKEN,
        PASSWORD,
        INTENT,
        ORIGIN,
      ),
    ).resolves.toBeUndefined();
  });

  it('does not lift for a setup link, a replay or a refused link', async () => {
    const lift = jest.fn();
    await ceremony(lift).complete(
      'ACCOUNT_SETUP',
      TOKEN,
      PASSWORD,
      INTENT,
      ORIGIN,
    );
    await ceremony(lift, 'REPLAYED').complete(
      'PASSWORD_RECOVERY',
      TOKEN,
      PASSWORD,
      INTENT,
      ORIGIN,
    );
    await expect(
      ceremony(lift, 'INVALID').complete(
        'PASSWORD_RECOVERY',
        TOKEN,
        PASSWORD,
        INTENT,
        ORIGIN,
      ),
    ).rejects.toBeDefined();
    expect(lift).not.toHaveBeenCalled();
  });

  it('the lift looks the account up by id and zeroes only that account counter', async () => {
    const storage = new MemoryThrottlerStorage();
    const mine = unfamiliarBudgetKey('head@school.test');
    const other = unfamiliarBudgetKey('other@school.test');
    for (let i = 0; i < 3; i += 1) {
      await storage.increment(mine, 43_200_000, 1_000_000, 43_200_000);
      await storage.increment(other, 43_200_000, 1_000_000, 43_200_000);
    }
    const db = {
      $queryRaw: jest.fn().mockResolvedValue([{ email: 'Head@School.test' }]),
    };
    await liftUnfamiliarCeilingForUser(db as never, storage, USER);
    const counts = (key: string) =>
      [...storage.rows.entries()]
        .filter(([k]) => k.startsWith(`${key}|`))
        .map(([, r]) => r.count);
    expect(counts(mine)).toEqual([0]);
    expect(counts(other)).toEqual([3]);
    // No account, or a database fault: nothing thrown.
    await expect(
      liftUnfamiliarCeilingForUser(
        { $queryRaw: jest.fn().mockRejectedValue(new Error('x')) } as never,
        storage,
        USER,
      ),
    ).resolves.toBeUndefined();
    await expect(
      liftUnfamiliarCeiling(storage, 'a@b.test'),
    ).resolves.toBeUndefined();
  });
});
