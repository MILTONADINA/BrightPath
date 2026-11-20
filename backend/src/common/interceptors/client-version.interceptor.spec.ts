/**
 * Feature 35 FR-016 / US-35.6 (O-35-1, O-35-2, O-35-4): ClientVersionInterceptor
 * refuses an out-of-window web build with CLIENT.VERSION.UNSUPPORTED 426 before
 * the handler runs, adds Deprecation/Sunset/Link inside a deprecation period,
 * only logs native verdicts and refuses nobody without a verified policy.
 * Written by the feature-35 coder; not yet run (owner order 2026-11-10).
 */
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { lastValueFrom, of } from 'rxjs';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { Public } from '../../auth/public.decorator';
import type { ClientSupportPolicyLoad } from '../client-support-policy.helper';
import { ClientVersionInterceptor } from './client-version.interceptor';

jest.mock('../../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: jest.fn(() => false),
}));

const verified: ClientSupportPolicyLoad = {
  state: 'verified',
  policy: {
    policyVersion: '2026.11.1',
    policyDigest: `sha256:${'a'.repeat(64)}`,
    effectiveFrom: new Date('2026-01-01T00:00:00Z'),
    expiresAt: new Date('2099-01-01T00:00:00Z'),
    entries: [
      {
        kind: 'web',
        platform: 'web',
        channel: 'stable',
        minSupportedBuild: 100,
        latestBuild: 101,
        deprecatedBelowBuild: 101,
        deprecatedSince: new Date('2026-11-05T00:00:00Z'),
        sunsetAt: new Date('2026-12-01T00:00:00Z'),
        migrationGuideUrl: '/docs/upgrade',
        updateTarget: '/',
      },
      {
        kind: 'native',
        platform: 'ios',
        channel: 'stable',
        minSupportedBuild: 40,
        latestBuild: 45,
        updateTarget: 'https://apps.apple.com/app/id1',
      },
    ],
  },
};

class Protected {
  read(): string {
    return 'ok';
  }
}
@Public()
class PreAuth {
  versionCheck(): string {
    return 'ok';
  }
}

function harness(
  cls: new () => object,
  method: string,
  platform: string,
  build: string,
) {
  const headers: Record<string, string> = {
    'x-client-platform': platform,
    'x-client-channel': 'stable',
    'x-client-build': build,
  };
  const setHeader = jest.fn();
  const handler = (cls.prototype as Record<string, unknown>)[method];
  const context = {
    getType: () => 'http',
    getClass: () => cls,
    getHandler: () => handler,
    switchToHttp: () => ({
      getRequest: () => ({ headers }),
      getResponse: () => ({ setHeader }),
    }),
  } as unknown as ExecutionContext;
  const handle = jest.fn(() => of('business-effect'));
  return { context, next: { handle } as CallHandler, handle, setHeader };
}

const make = (load: ClientSupportPolicyLoad) => {
  const i = new ClientVersionInterceptor(new Reflector(), load);
  const logger = (i as unknown as { logger: Record<string, () => void> })
    .logger;
  for (const level of ['log', 'warn', 'debug']) {
    jest.spyOn(logger, level as 'log').mockImplementation(() => undefined);
  }
  return i;
};

describe('FR-016 / US-35.6 ClientVersionInterceptor', () => {
  it('O-35-4: refuses an out-of-window web build with 426 before any business effect', async () => {
    const h = harness(Protected, 'read', 'web', '99');
    let thrown: unknown;
    try {
      await lastValueFrom(make(verified).intercept(h.context, h.next));
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(DomainException);
    const ex = thrown as DomainException;
    expect(ex.code).toBe(ErrorCode.CLIENT_VERSION_UNSUPPORTED);
    expect(ex.getStatus()).toBe(426);
    expect(ex.details).toEqual({
      retryable: false,
      safe_details: { minimum_supported_build: 100, update_target: '/' },
    });
    expect(h.handle).not.toHaveBeenCalled();
  });

  it('O-35-1: a web build newer than latest_build (outside the one-release window) is refused', async () => {
    const h = harness(Protected, 'read', 'web', '102');
    await expect(
      lastValueFrom(make(verified).intercept(h.context, h.next)),
    ).rejects.toBeInstanceOf(DomainException);
    expect(h.handle).not.toHaveBeenCalled();
  });

  it('API_DESIGN_SPEC section 5: a deprecated build gets Deprecation, Sunset and Link', async () => {
    const h = harness(Protected, 'read', 'web', '100');
    await expect(
      lastValueFrom(make(verified).intercept(h.context, h.next)),
    ).resolves.toBe('business-effect');
    const names = h.setHeader.mock.calls.map((c) => c[0]).sort();
    expect(names).toEqual(['Deprecation', 'Link', 'Sunset']);
  });

  it('the current web build passes untouched', async () => {
    const h = harness(Protected, 'read', 'web', '101');
    await lastValueFrom(make(verified).intercept(h.context, h.next));
    expect(h.handle).toHaveBeenCalledTimes(1);
    expect(h.setHeader).not.toHaveBeenCalled();
  });

  it('native forced update stays disabled: an unsupported native build is logged, not refused', async () => {
    const h = harness(Protected, 'read', 'ios', '1');
    await lastValueFrom(make(verified).intercept(h.context, h.next));
    expect(h.handle).toHaveBeenCalledTimes(1);
  });

  it('Rollout step 1: no policy file refuses nobody', async () => {
    const h = harness(Protected, 'read', 'web', '1');
    await lastValueFrom(make({ state: 'absent' }).intercept(h.context, h.next));
    expect(h.handle).toHaveBeenCalledTimes(1);
  });

  it('Rollout step 1: a policy whose digest does not verify refuses nobody', async () => {
    const h = harness(Protected, 'read', 'web', '1');
    const load: ClientSupportPolicyLoad = {
      state: 'unverified',
      reason: 'digest_mismatch',
      candidate: verified.state === 'verified' ? verified.policy : null,
    };
    await lastValueFrom(make(load).intercept(h.context, h.next));
    expect(h.handle).toHaveBeenCalledTimes(1);
  });

  it('the public pre-auth version route stays reachable for an outdated web build', async () => {
    const h = harness(PreAuth, 'versionCheck', 'web', '1');
    await lastValueFrom(make(verified).intercept(h.context, h.next));
    expect(h.handle).toHaveBeenCalledTimes(1);
  });

  it('loads no policy from an unset environment (absent, report-only)', () => {
    const saved = process.env.CLIENT_SUPPORT_POLICY_PATH;
    delete process.env.CLIENT_SUPPORT_POLICY_PATH;
    try {
      const i = new ClientVersionInterceptor(new Reflector());
      expect((i as unknown as { load: ClientSupportPolicyLoad }).load).toEqual({
        state: 'absent',
      });
    } finally {
      if (saved !== undefined) process.env.CLIENT_SUPPORT_POLICY_PATH = saved;
    }
  });
});
