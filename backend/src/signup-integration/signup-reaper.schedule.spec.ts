/** P8-64: abandoned sign-ups expire on a schedule, in a practice runtime only. */
import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { SIGNUP_PERSON_BFF_RUNTIME } from './signup-person-bff.runtime';
import { SignupIntegrationModule } from './signup-integration.module';
import {
  SIGNUP_REAPER_PERIOD_MS,
  SignupReaperSchedule,
} from './signup-reaper.schedule';

async function started(runtime: unknown) {
  const module = await Test.createTestingModule({
    providers: [
      { provide: SIGNUP_PERSON_BFF_RUNTIME, useValue: runtime },
      SignupReaperSchedule,
    ],
  }).compile();
  const app = module.createNestApplication();
  await app.init();
  return app;
}

describe('P8-64 abandoned sign-up reaper schedule', () => {
  beforeEach(() => jest.useFakeTimers({ doNotFake: ['nextTick'] }));
  afterEach(() => jest.useRealTimers());

  it('is part of the sign-up module', () => {
    expect(
      Reflect.getMetadata('providers', SignupIntegrationModule),
    ).toContain(SignupReaperSchedule);
  });

  it('expires abandoned sign-ups every period without a new sign-up, and stops on close', async () => {
    const reap = jest.fn().mockResolvedValue([]);
    const app = await started({ safeguards: { reaper: { reap } } });
    expect(reap).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(SIGNUP_REAPER_PERIOD_MS);
    expect(reap.mock.calls).toEqual([[{ limit: 100, dryRun: false }]]);
    await jest.advanceTimersByTimeAsync(SIGNUP_REAPER_PERIOD_MS);
    expect(reap).toHaveBeenCalledTimes(2);
    await app.close();
    await jest.advanceTimersByTimeAsync(SIGNUP_REAPER_PERIOD_MS);
    expect(reap).toHaveBeenCalledTimes(2);
  });

  it('logs a failed run without its detail and runs again', async () => {
    const logged = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const reap = jest
      .fn()
      .mockRejectedValueOnce(new Error('person@example.test'))
      .mockResolvedValue([]);
    const app = await started({ safeguards: { reaper: { reap } } });
    await jest.advanceTimersByTimeAsync(SIGNUP_REAPER_PERIOD_MS * 2);
    expect(reap).toHaveBeenCalledTimes(2);
    expect(logged.mock.calls).toEqual([['abandoned sign-up expiry failed']]);
    await app.close();
    logged.mockRestore();
  });

  // The runtime is null unless practice sign-up is admitted
  // (createSignupPersonBffRuntime), so a release runtime schedules nothing.
  it('schedules nothing where practice sign-up is not admitted', async () => {
    const app = await started(null);
    expect(jest.getTimerCount()).toBe(0);
    await app.close();
  });
});
