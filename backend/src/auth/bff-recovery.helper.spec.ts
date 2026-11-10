import {
  BadRequestException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { BffRecoveryLifecycle } from './bff-recovery.helper';

const userId = '20000000-0000-4000-8000-000000000001';

function fixtures(overrides: Partial<Record<string, jest.Mock>> = {}) {
  const calls: string[] = [];
  const track = (name: string, impl: jest.Mock) =>
    jest.fn(async (...args: unknown[]) => {
      calls.push(name);
      return impl(...args);
    });
  const provider = {
    requestRecovery:
      overrides.requestRecovery ?? track('request', async () => undefined),
    verifyRecovery:
      overrides.verifyRecovery ??
      track('verify', async () => ({
        accessToken: 'acc-1',
        refreshToken: 'ref-1',
      })),
    updatePassword:
      overrides.updatePassword ?? track('password', async () => undefined),
    signOutGlobal:
      overrides.signOutGlobal ?? track('signout', async () => undefined),
  };
  const store = {
    revokeAll: overrides.revokeAll ?? track('revokeAll', async () => undefined),
  };
  const strategy = {
    validateProviderAccessToken:
      overrides.validate ??
      track('validate', async () => ({ userId, tenant_id: null })),
  };
  const lifecycle = new BffRecoveryLifecycle(
    store as never,
    provider as never,
    strategy as never,
    { allow: jest.fn(async () => true) },
  );
  return { lifecycle, provider, store, strategy, calls };
}

describe('BffRecoveryLifecycle (BP-IDENTITY-RECOVERY-001)', () => {
  it('request forwards the address to the provider and reports nothing about it', async () => {
    const { lifecycle, provider } = fixtures();
    await expect(
      lifecycle.request('user@school.example'),
    ).resolves.toBeUndefined();
    expect(provider.requestRecovery).toHaveBeenCalledWith(
      'user@school.example',
    );
  });

  it('request answers identically when the provider call fails, without any account signal', async () => {
    const { lifecycle } = fixtures({
      requestRecovery: jest
        .fn()
        .mockRejectedValue(new ServiceUnavailableException()),
    });
    await expect(
      lifecycle.request('user@school.example'),
    ).resolves.toBeUndefined();
  });

  it('complete revokes every BFF session of the verified subject before the password changes, then signs out', async () => {
    const { lifecycle, provider, store, calls } = fixtures();
    await expect(
      lifecycle.complete('hash-1', 'New-Pass-Phrase-1'),
    ).resolves.toBeUndefined();
    expect(provider.verifyRecovery).toHaveBeenCalledWith('hash-1');
    expect(provider.updatePassword).toHaveBeenCalledWith(
      'acc-1',
      'New-Pass-Phrase-1',
    );
    expect(store.revokeAll).toHaveBeenCalledWith(userId);
    expect(calls).toEqual([
      'verify',
      'validate',
      'revokeAll',
      'password',
      'signout',
    ]);
  });

  it('complete refuses an unverifiable token without changing any password or session', async () => {
    const { lifecycle, provider, store } = fixtures({
      verifyRecovery: jest.fn().mockRejectedValue(new BadRequestException('x')),
    });
    await expect(
      lifecycle.complete('bad', 'New-Pass-Phrase-1'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(provider.updatePassword).not.toHaveBeenCalled();
    expect(store.revokeAll).not.toHaveBeenCalled();
  });

  it('complete denies a provider token whose subject cannot be validated', async () => {
    const { lifecycle, provider, store } = fixtures({
      validate: jest.fn().mockRejectedValue(new Error('bad token')),
    });
    await expect(
      lifecycle.complete('hash-1', 'New-Pass-Phrase-1'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(provider.updatePassword).not.toHaveBeenCalled();
    expect(store.revokeAll).not.toHaveBeenCalled();
  });

  it('a refused password is reported and never as success; sessions were already ended, fail-closed', async () => {
    const { lifecycle, store, provider, calls } = fixtures({
      updatePassword: jest.fn().mockRejectedValue(new BadRequestException('x')),
    });
    await expect(
      lifecycle.complete('hash-1', 'New-Pass-Phrase-1'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(store.revokeAll).toHaveBeenCalledWith(userId);
    expect(provider.updatePassword).toHaveBeenCalledTimes(1);
    expect(calls).toEqual(['verify', 'validate', 'revokeAll']);
    expect(provider.signOutGlobal).not.toHaveBeenCalled();
  });

  it('complete surfaces a failed session revocation and never changes the password', async () => {
    const { lifecycle, provider } = fixtures({
      revokeAll: jest.fn().mockRejectedValue(new ServiceUnavailableException()),
    });
    await expect(
      lifecycle.complete('hash-1', 'New-Pass-Phrase-1'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(provider.updatePassword).not.toHaveBeenCalled();
    expect(provider.signOutGlobal).not.toHaveBeenCalled();
  });

  it('a failed provider sign-out is retried once, then logged without identifiers', async () => {
    const logged = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const { lifecycle, store, provider } = fixtures({
      signOutGlobal: jest
        .fn()
        .mockRejectedValue(new ServiceUnavailableException()),
    });
    await expect(
      lifecycle.complete('hash-1', 'New-Pass-Phrase-1'),
    ).resolves.toBeUndefined();
    expect(store.revokeAll).toHaveBeenCalledWith(userId);
    expect(provider.signOutGlobal).toHaveBeenCalledTimes(2);
    expect(logged).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(logged.mock.calls)).not.toMatch(
      /acc-1|hash-1|New-Pass-Phrase-1/,
    );
    logged.mockRestore();
  });

  it('a provider sign-out that succeeds on retry is not logged', async () => {
    const logged = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const { lifecycle, provider } = fixtures({
      signOutGlobal: jest
        .fn()
        .mockRejectedValueOnce(new ServiceUnavailableException())
        .mockResolvedValueOnce(undefined),
    });
    await expect(
      lifecycle.complete('hash-1', 'New-Pass-Phrase-1'),
    ).resolves.toBeUndefined();
    expect(provider.signOutGlobal).toHaveBeenCalledTimes(2);
    expect(logged).not.toHaveBeenCalled();
    logged.mockRestore();
  });

  it('rejects a password over the 72-byte bcrypt limit before any provider call', async () => {
    const { lifecycle, provider } = fixtures();
    const overLimit = 'é'.repeat(37); // 74 bytes, 37 characters
    await expect(
      lifecycle.complete('hash-1', overLimit),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(provider.verifyRecovery).not.toHaveBeenCalled();
  });
});
