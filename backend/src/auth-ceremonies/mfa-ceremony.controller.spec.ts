jest.mock('./mfa-elevation.helper', () => ({
  elevationSessionOf: jest.fn().mockReturnValue('sess-1'),
}));

import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { BffRequestIntakeGuard } from '../auth/bff-request-intake.guard';
import { BffHttpPolicy, BFF_COOKIE } from '../auth/bff-http-policy.helper';
import { BffSessionCrypto } from '../auth/bff-session-crypto.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { MfaCeremonyController } from './mfa-ceremony.controller';
import { elevationSessionOf } from './mfa-elevation.helper';

describe('MfaCeremonyController', () => {
  const mfa = {
    enrol: jest.fn().mockResolvedValue('enrolment'),
    listFactors: jest.fn().mockResolvedValue({ factors: [] }),
    challenge: jest.fn().mockResolvedValue('result'),
    replace: jest.fn().mockResolvedValue('replaced'),
    remove: jest.fn().mockResolvedValue('removed'),
  };
  const ctl = new MfaCeremonyController(mfa as never);
  const req = { user: { sub: 'u-1' } } as never;

  it('binds every ceremony to the authenticated subject, never the body', async () => {
    await expect(
      ctl.enrol(req, { factor_type: 'totp', friendly_name: 'phone' } as never),
    ).resolves.toBe('enrolment');
    expect(mfa.enrol).toHaveBeenCalledWith('u-1', 'totp', 'phone');
    await expect(ctl.factors(req)).resolves.toEqual({ factors: [] });
    expect(mfa.listFactors).toHaveBeenCalledWith('u-1');
    await expect(
      ctl.replace(req, {
        factor_id: 'f1',
        replacement_factor_id: 'f2',
      } as never),
    ).resolves.toBe('replaced');
    expect(mfa.replace).toHaveBeenCalledWith('u-1', 'f1', 'f2');
    await expect(ctl.remove(req, { factor_id: 'f1' } as never)).resolves.toBe(
      'removed',
    );
    expect(mfa.remove).toHaveBeenCalledWith('u-1', 'f1');
  });

  it('elevates only the current session resolved for the subject', async () => {
    await expect(
      ctl.challenge(req, { factor_id: 'f1', code: '123456' } as never),
    ).resolves.toBe('result');
    expect(elevationSessionOf).toHaveBeenCalledWith(req, 'u-1');
    expect(mfa.challenge).toHaveBeenCalledWith('u-1', 'f1', '123456', 'sess-1');
  });

  it('fails closed without an actor subject', () => {
    expect(() => ctl.factors({ user: {} } as never)).toThrow(
      UnauthorizedException,
    );
    expect(() =>
      ctl.challenge({ user: { sub: '' } } as never, {} as never),
    ).toThrow(UnauthorizedException);
    expect(mfa.challenge).toHaveBeenCalledTimes(1);
  });

  it('SEC-048 refuses the native-only challenge after a real BFF intake', async () => {
    const crypto = new BffSessionCrypto('v1', [
      {
        id: 'v1',
        handleKey: Buffer.alloc(32, 11),
        encryptionKey: Buffer.alloc(32, 12),
      },
    ]);
    const policy = new BffHttpPolicy(
      'https://portal.example.test',
      120,
      crypto,
    );
    const handle = crypto.createHandle().handle;
    const headers = {
      cookie: `${BFF_COOKIE}=${handle}`,
      origin: 'https://portal.example.test',
      'sec-fetch-site': 'same-origin',
      'sec-fetch-mode': 'cors',
      'sec-fetch-dest': 'empty',
      'x-bp-csrf': policy.csrfToken(handle),
    };
    const browser: AuthenticatedRequest = Object.assign(Object.create(null), {
      method: 'POST',
      headers,
      rawHeaders: Object.entries(headers).flat(),
    });
    const context: ExecutionContext = Object.assign(Object.create(null), {
      switchToHttp: () => ({
        getRequest: () => browser,
        getResponse: () => ({ set: jest.fn() }),
      }),
    });
    await new BffRequestIntakeGuard(policy, {
      authenticate: async () =>
        Object.assign(Object.create(null), {
          userId: 'u-1',
          sub: 'u-1',
          tenant_id: null,
        }),
    }).canActivate(context);
    const callsBefore = mfa.challenge.mock.calls.length;
    let refusal: unknown;
    try {
      ctl.challenge(browser, {
        factor_id: 'f1',
        code: '123456',
        intent_id: 'fixture-intent',
      });
    } catch (error) {
      refusal = error;
    }
    // INV-SEC-275: the one portal-channel refusal code, status 403.
    expect(refusal).toBeInstanceOf(DomainException);
    expect((refusal as DomainException).code).toBe(
      ErrorCode.AUTH_CREDENTIAL_CHANNEL_NOT_ADMITTED,
    );
    expect((refusal as DomainException).getStatus()).toBe(403);
    expect(mfa.challenge).toHaveBeenCalledTimes(callsBefore);
  });
});
