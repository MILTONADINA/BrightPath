/**
 * Feature 42 US-42.1 (AC BP-BLUEPRINT-0112-AC-001): browser ceremonies are
 * invoked only through NestJS; a disabled ceremony or substituted state
 * produces no cookie, no provider token and no session row, and emits the
 * `disabled ceremony invocation` signal. While the switches are off the
 * controllers answer 404 and set nothing.
 */
import { NotFoundException } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ProviderCeremonyController } from './provider-ceremony.controller';
import { RecoveryCeremonyController } from './recovery-ceremony.controller';
import { ProviderCeremonyFlow } from './provider-ceremony.helper';
import {
  CEREMONY_SIGNALS,
  type CeremonySignal,
} from './ceremony-signals.helper';
import { IDENTITY_OPAQUE_MESSAGE } from './ceremony-catalogue';

const ORIGIN = 'https://portal.example.test';

function response() {
  return { set: jest.fn(), setHeader: jest.fn() };
}

function request(headers: Record<string, string> = {}) {
  const all = { origin: ORIGIN, ...headers };
  return {
    method: 'POST',
    headers: all,
    rawHeaders: Object.entries(all).flat(),
  };
}

function runtimeWith(
  signals: CeremonySignal[],
  attempts: Record<string, jest.Mock>,
) {
  const policy = {
    sessionHandle: jest.fn().mockReturnValue(null),
    assertAnonymousUnsafe: jest.fn(),
    clearCookie: jest.fn(),
  };
  return {
    policy,
    providerFlow: new ProviderCeremonyFlow({
      attempts: attempts as never,
      signals: { emit: (s) => signals.push(s) },
      origin: ORIGIN,
      adapter: null,
      session: null,
    }),
  };
}

describe('US-42.1 ceremonies stay inside NestJS', () => {
  it('answers 404 with no cookie while BFF_CEREMONIES_ENABLED is off (runtime null)', async () => {
    const res = response();
    const provider = new ProviderCeremonyController(null, null);
    await expect(
      provider.callback(
        { ceremony: 'OAUTH', state: 'x', code: 'c', redirect: '/' },
        request() as never,
        res as never,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    const recovery = new RecoveryCeremonyController(null);
    await expect(
      recovery.startRecovery({ email: 'a@b.test' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(res.setHeader).not.toHaveBeenCalled();
  });

  it('a disabled provider callback sets no cookie, creates no session and emits the signal', async () => {
    const signals: CeremonySignal[] = [];
    const attempts = {
      findByState: jest
        .fn()
        .mockResolvedValue({ id: '22222222-2222-4222-8222-222222222222' }),
      invalidate: jest.fn().mockResolvedValue(undefined),
      begin: jest.fn(),
      consume: jest.fn(),
      invalidateFlight: jest.fn(),
    };
    const runtime = runtimeWith(signals, attempts);
    const bff = {
      policy: { sessionCookie: jest.fn(), csrfToken: jest.fn() },
      idleMs: 1,
    };
    const res = response();
    const controller = new ProviderCeremonyController(
      runtime as never,
      bff as never,
    );
    const error = await controller
      .callback(
        { ceremony: 'OAUTH', state: 'S'.repeat(43), code: 'c', redirect: '/' },
        request() as never,
        res as never,
      )
      .catch((e) => e);
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe('RELEASE.OPERATION.DISABLED');
    expect(res.setHeader).not.toHaveBeenCalled();
    expect(bff.policy.sessionCookie).not.toHaveBeenCalled();
    expect(attempts.invalidate).toHaveBeenCalled();
    expect(attempts.consume).not.toHaveBeenCalled();
    expect(signals.map((s) => s.signal)).toEqual([
      CEREMONY_SIGNALS.DISABLED_INVOCATION,
    ]);
  });

  it('a disabled provider start never yields an authorization URL', async () => {
    const signals: CeremonySignal[] = [];
    const attempts = {
      begin: jest.fn(),
      findByState: jest.fn(),
      invalidate: jest.fn(),
      consume: jest.fn(),
      invalidateFlight: jest.fn(),
    };
    const controller = new ProviderCeremonyController(
      runtimeWith(signals, attempts) as never,
      {} as never,
    );
    for (const ceremony of ['OAUTH', 'PASSKEY', 'MAGIC_LINK', 'OTP'] as const) {
      await expect(
        controller.start({ ceremony, redirect: '/' }, request() as never),
      ).rejects.toBeInstanceOf(DomainException);
    }
    expect(attempts.begin).not.toHaveBeenCalled();
    expect(signals).toHaveLength(4);
  });

  it('recovery start is mediated by NestJS and answers the identity-opaque body', async () => {
    const recovery = { startRecovery: jest.fn().mockResolvedValue(undefined) };
    const controller = new RecoveryCeremonyController({ recovery } as never);
    await expect(
      controller.startRecovery({ email: 'someone@school.test' }),
    ).resolves.toEqual({
      message: IDENTITY_OPAQUE_MESSAGE,
    });
    expect(recovery.startRecovery).toHaveBeenCalledWith(
      'someone@school.test',
      undefined,
    );
  });
});
