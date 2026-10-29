import * as sessionTracking from './session-tracking.helper';
import {
  BffCeremonyRuntime,
  type BffCeremonyDependencies,
} from './bff-ceremony.runtime';
import { BffWebSessionRuntime } from './bff-web-session.runtime';
import { BffCeremonyStore } from './bff-ceremony.store';
import { BFF_CEREMONY_ENV } from './bff-ceremony-config.helper';
import {
  CEREMONY_CONFIG,
  PORTAL_ORIGIN,
  makeCeremonyHarness,
} from '../../test/support/bff-ceremony-fixtures';
import { double } from '../../test/support/test-double';

const E = BFF_CEREMONY_ENV;
const env = {
  [E.enabled]: 'true',
  [E.recoveryLinkSeconds]: '1800',
  [E.setupLinkSeconds]: '259200',
  [E.issueWindowSeconds]: '3600',
  [E.issueLimit]: '3',
  [E.claimAttempts]: '5',
  [E.verificationWindowSeconds]: '900',
  [E.verificationLimit]: '5',
};

describe('INV-SEC-030 ceremony runtime', () => {
  const h = makeCeremonyHarness();
  const profilesUpdateMany = jest.fn().mockResolvedValue({ count: 1 });
  const terminateAllSessions = jest
    .spyOn(sessionTracking, 'revokeAllUserSessions')
    .mockResolvedValue({ count: 0 });
  const terminateOthers = jest.fn().mockResolvedValue(undefined);
  const revokeAll = jest.fn().mockResolvedValue(undefined);
  const web = { ...h.components.web, store: { revokeAll } } as never;
  const deps = (): BffCeremonyDependencies => ({
    directory: h.directory,
    admin: h.admin,
    db: { profiles: { updateMany: profilesUpdateMany } } as never,
    security: { executeTerminateAllOtherSessionsByToken: terminateOthers },
    strategy: h.strategy,
  });

  it('is disabled, answering nothing, unless the exact flag is set', () => {
    const session = BffWebSessionRuntime.disabled();
    expect(
      BffCeremonyRuntime.fromEnvironment({}, session, deps()).components,
    ).toBeNull();
    expect(
      BffCeremonyRuntime.fromEnvironment(
        { [E.enabled]: 'TRUE' },
        session,
        deps(),
      ).components,
    ).toBeNull();
    expect(BffCeremonyRuntime.disabled().components).toBeNull();
  });

  it('refuses to start enabled over a disabled session runtime or with any invalid value', () => {
    expect(() =>
      BffCeremonyRuntime.fromEnvironment(
        env,
        BffWebSessionRuntime.disabled(),
        deps(),
      ),
    ).toThrow('Invalid BFF ceremony configuration: BFF_WEB_SESSION_ENABLED');
    const session = double<BffWebSessionRuntime>({ components: web });
    expect(() =>
      BffCeremonyRuntime.fromEnvironment(
        { ...env, [E.issueLimit]: '0' },
        session,
        deps(),
      ),
    ).toThrow(`Invalid BFF ceremony configuration: ${E.issueLimit}`);
  });

  it('builds the enabled runtime from the environment over an enabled session runtime', () => {
    const session = double<BffWebSessionRuntime>({ components: web });
    const runtime = BffCeremonyRuntime.fromEnvironment(env, session, deps());
    expect(runtime.components).not.toBeNull();
    expect(runtime.components!.config).toMatchObject({
      recoveryLinkMs: 1_800_000,
      setupLinkMs: 259_200_000,
      issueLimit: 3,
    });
    expect(runtime.components!.web).toBe(web);
  });

  it('assembles one store bound to the configured origin and the account effects', async () => {
    const runtime = BffCeremonyRuntime.fromConfig(CEREMONY_CONFIG, web, deps());
    const { components } = runtime;
    expect(components!.store).toBeInstanceOf(BffCeremonyStore);
    expect(components!.config).toBe(CEREMONY_CONFIG);
    expect(components!.strategy).toBe(h.strategy);

    jest.useFakeTimers({ now: new Date('2026-10-07T12:00:00.750Z') });
    await components!.effects.revokeAllSessions('u1');
    expect(revokeAll).toHaveBeenCalledWith('u1');
    // The native cutoff is stamped at the START of the current second, so a
    // sign-in in the very same second is never locked out by its own cutoff.
    expect(terminateAllSessions).toHaveBeenCalledWith(expect.anything(), 'u1', {
      now: new Date('2026-10-07T11:59:59.999Z'),
    });
    // Portal-only revocation (the epoch bump) never touches native sessions.
    revokeAll.mockClear();
    terminateAllSessions.mockClear();
    await components!.effects.revokePortalSessions('u1');
    expect(revokeAll).toHaveBeenCalledWith('u1');
    expect(terminateAllSessions).not.toHaveBeenCalled();
    // Native termination keeps the replacement session, or ends everything.
    await components!.effects.terminateOtherNativeSessions('u1', 'keep-me');
    expect(terminateOthers).toHaveBeenCalledWith('u1', 'keep-me');
    expect(terminateAllSessions).not.toHaveBeenCalled();
    await components!.effects.terminateOtherNativeSessions('u1', null);
    expect(terminateAllSessions).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
    await components!.effects.clearForcedPasswordChange('u1');
    expect(profilesUpdateMany).toHaveBeenCalledWith({
      where: { id: 'u1' },
      data: { must_change_password: false },
    });
  });

  it('records a step-up on the exact tenant, user and provider session', async () => {
    const dbSpy = jest.requireActual('./auth-identity.helpers');
    const record = jest
      .spyOn(dbSpy, 'recordReauth')
      .mockResolvedValue(1 as never);
    const runtime = BffCeremonyRuntime.fromConfig(CEREMONY_CONFIG, web, deps());
    const at = new Date('2026-10-07T12:00:00.000Z');
    await expect(
      runtime.components!.effects.recordReauthentication(
        { tenantId: 't1', userId: 'u1', sessionId: 's1' },
        at,
      ),
    ).resolves.toBe(1);
    expect(record).toHaveBeenCalledWith(
      expect.anything(),
      't1',
      'u1',
      's1',
      at,
    );
    record.mockRestore();
    expect(PORTAL_ORIGIN).toContain('https://');
  });
});
