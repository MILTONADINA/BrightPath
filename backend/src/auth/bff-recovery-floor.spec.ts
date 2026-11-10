import { Logger } from '@nestjs/common';
import {
  BffRecoveryLifecycle,
  RECOVERY_REQUEST_FLOOR_MS,
} from './bff-recovery.helper';

/**
 * Item 1 (fix round 2): every recovery request branch answers the identical
 * body and no sooner than RECOVERY_REQUEST_FLOOR_MS after the request started.
 */

function lifecycle(overrides: {
  allow?: boolean;
  requestRecovery?: jest.Mock;
}): BffRecoveryLifecycle {
  const provider = {
    requestRecovery:
      overrides.requestRecovery ?? jest.fn(async () => undefined),
    verifyRecovery: jest.fn(),
    updatePassword: jest.fn(),
    signOutGlobal: jest.fn(),
  };
  const budget = { allow: jest.fn(async () => overrides.allow ?? true) };
  return new BffRecoveryLifecycle(
    { revokeAll: jest.fn() } as never,
    provider as never,
    { validateProviderAccessToken: jest.fn() } as never,
    budget,
  );
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('recovery request timing floor (fix round 2, item 1)', () => {
  it('sets the floor to 800 ms', () => {
    expect(RECOVERY_REQUEST_FLOOR_MS).toBe(800);
  });

  it.each([
    ['sent', {}],
    ['unknown identity (provider resolves the same way)', {}],
    [
      'mailer outage',
      {
        requestRecovery: jest.fn(async () => {
          throw new Error('mailer down');
        }),
      },
    ],
    ['budget exhausted', { allow: false }],
  ])(
    'holds the %s branch to the floor and answers an identical body',
    async (_branch, overrides) => {
      const life = lifecycle(overrides);
      let settled = false;
      let body: unknown = 'unset';
      const run = life.request('user@school.example').then((value) => {
        body = value;
        settled = true;
      });

      await jest.advanceTimersByTimeAsync(RECOVERY_REQUEST_FLOOR_MS - 1);
      expect(settled).toBe(false);

      await jest.advanceTimersByTimeAsync(1);
      await run;
      expect(settled).toBe(true);
      expect(body).toBeUndefined();
    },
  );

  it('adds no delay when the branch already took longer than the floor', async () => {
    const slow = jest.fn(
      () => new Promise<void>((resolve) => setTimeout(resolve, 1_000)),
    );
    const life = lifecycle({ requestRecovery: slow });
    let settled = false;
    const run = life.request('user@school.example').then(() => {
      settled = true;
    });

    await jest.advanceTimersByTimeAsync(999);
    expect(settled).toBe(false);
    await jest.advanceTimersByTimeAsync(1);
    await run;
    expect(settled).toBe(true);
  });
});
