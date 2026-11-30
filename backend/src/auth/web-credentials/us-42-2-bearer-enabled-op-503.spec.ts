import { Logger, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ServiceUnavailableException } from '@nestjs/common';
import { releaseAuthorityUnavailable } from '../../common/guards/release-admission.guard';
import { CredentialChannelGuard } from './credential-channel.guard';

jest.mock('../bff-request-intake.guard', () => {
  const validated = new WeakSet<object>();
  return {
    hasValidatedBffPrincipal: (req: object) => validated.has(req),
    __markBff: (req: object) => validated.add(req),
  };
});
const { __markBff } = require('../bff-request-intake.guard') as {
  __markBff: (req: object) => void;
};

const ENABLED = 'backend:POST /api/v1/attendance/mark';
const MANIFEST = { [ENABLED]: ['BFF_SESSION'] } as const;
const USER = '11111111-1111-4111-8111-111111111111';
const TENANT = '44444444-4444-4444-8444-444444444444';

function request(path: string, extra: object = {}) {
  return {
    method: 'POST',
    baseUrl: '',
    route: { path },
    headers: { authorization: 'Bearer signed.valid.token' },
    ...extra,
  };
}

function ctx(req: object): ExecutionContext {
  return {
    getHandler: () => () => undefined,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}

describe('US-42.2 a Bearer request to an enabled V1 operation is denied by the channel rule with the registered 503', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
  });
  afterEach(() => warn.mockRestore());

  it('denies a Bearer request at the global stage, before Bearer validation, tenant resolution or the handler', () => {
    const handler = jest.fn();
    const guard = new CredentialChannelGuard(new Reflector(), MANIFEST);
    let thrown: unknown;
    try {
      if (guard.canActivate(ctx(request('/api/v1/attendance/mark')))) handler();
    } catch (error) {
      thrown = error;
    }
    expect(handler).not.toHaveBeenCalled();
    expect(thrown).toBeInstanceOf(ServiceUnavailableException);
    expect((thrown as ServiceUnavailableException).getStatus()).toBe(503);
    expect((thrown as ServiceUnavailableException).getResponse()).toEqual(
      releaseAuthorityUnavailable().getResponse(),
    );
  });

  it('denies a Bearer principal established after route authentication too', () => {
    const guard = new CredentialChannelGuard(new Reflector(), MANIFEST);
    const bearer = request('/api/v1/attendance/mark', {
      user: { userId: USER, tenant_id: TENANT },
    });
    expect(() => guard.canActivate(ctx(bearer))).toThrow(
      ServiceUnavailableException,
    );
  });

  it('admits the same operation for a BFF-session principal', () => {
    const guard = new CredentialChannelGuard(new Reflector(), MANIFEST);
    const bff = request('/api/v1/attendance/mark', {
      user: { userId: USER, tenant_id: TENANT },
    });
    __markBff(bff);
    expect(guard.canActivate(ctx(bff))).toBe(true);
  });

  it('leaves an operation that is not enabled to stage one', () => {
    const guard = new CredentialChannelGuard(new Reflector(), MANIFEST);
    expect(guard.canActivate(ctx(request('/api/v1/grades')))).toBe(true);
  });

  it('logs the denial by reason only, never the principal, tenant or token', () => {
    const guard = new CredentialChannelGuard(new Reflector(), MANIFEST);
    const bearer = request('/api/v1/attendance/mark', {
      user: { userId: USER, tenant_id: TENANT },
    });
    expect(() => guard.canActivate(ctx(bearer))).toThrow();
    const logged = warn.mock.calls.map((c) => String(c[0])).join('\n');
    expect(logged).toContain('credential_mode.rejected');
    expect(logged).not.toContain(USER);
    expect(logged).not.toContain(TENANT);
    expect(logged).not.toContain('signed.valid.token');
  });
});
