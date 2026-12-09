import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { timingSafeEqual } from 'crypto';
import { CronSecretGuard } from './cron-secret.guard';
import { ServiceRoleBearerGuard } from './service-role-bearer.guard';
import { routeContext } from '../testing/app-module-routes.spec-helper';

// Observe (not replace) every timingSafeEqual call the guards make.
jest.mock('crypto', () => {
  const actual = jest.requireActual<typeof import('crypto')>('crypto');
  return { ...actual, timingSafeEqual: jest.fn(actual.timingSafeEqual) };
});
const timingSafeEqualMock = jest.mocked(timingSafeEqual);

/**
 * IFE-65 attack tests: the scheduler credential (CRON_SECRET) and the machine
 * credential (SUPABASE_SERVICE_ROLE_KEY) are separate. Neither guard admits the
 * other's bearer, a principal's bearer, or an empty bearer when its configured
 * secret is unset or empty, and both compare through timingSafeEqual.
 */
const CRON = 'cron-secret-synthetic-0123456789';
const SERVICE = 'service-role-synthetic-012345678';
// Same length as CRON, different bytes.
const CRON_SAME_LENGTH_WRONG = 'cron-secret-synthetic-0123456780';
// A synthetic tenant principal's access token (JWT shape, not a real token).
const PRINCIPAL_JWT = 'eyJhbG...dXJl';

type Guard = { canActivate(context: ExecutionContext): boolean };

const contextWith = (authorization?: string): ExecutionContext => {
  const request = {
    headers: authorization === undefined ? {} : { authorization },
  };
  return routeContext(
    {
      binding: 'GET /fixture',
      controller: CronSecretGuard,
      handler: () => true,
    },
    request,
  );
};

const saved = {
  cron: process.env.CRON_SECRET,
  service: process.env.SUPABASE_SERVICE_ROLE_KEY,
};

function setEnv(name: string, value: string | undefined): void {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

afterEach(() => {
  setEnv('CRON_SECRET', saved.cron);
  setEnv('SUPABASE_SERVICE_ROLE_KEY', saved.service);
  timingSafeEqualMock.mockClear();
});

const guards: ReadonlyArray<{
  label: string;
  env: string;
  make: () => Guard;
}> = [
  {
    label: 'CronSecretGuard',
    env: 'CRON_SECRET',
    make: () => new CronSecretGuard(),
  },
  {
    label: 'ServiceRoleBearerGuard',
    env: 'SUPABASE_SERVICE_ROLE_KEY',
    make: () => new ServiceRoleBearerGuard(),
  },
];

describe('IFE-65: cron and service-role credentials are separate', () => {
  beforeEach(() => {
    process.env.CRON_SECRET = CRON;
    process.env.SUPABASE_SERVICE_ROLE_KEY = SERVICE;
  });

  it('IFE-65: CronSecretGuard refuses the service-role bearer', () => {
    expect(() =>
      new CronSecretGuard().canActivate(contextWith(`Bearer ${SERVICE}`)),
    ).toThrow(UnauthorizedException);
  });

  it('IFE-65: ServiceRoleBearerGuard refuses the cron bearer', () => {
    expect(() =>
      new ServiceRoleBearerGuard().canActivate(contextWith(`Bearer ${CRON}`)),
    ).toThrow(UnauthorizedException);
  });

  it('IFE-65: each guard still admits only its own bearer', () => {
    expect(
      new CronSecretGuard().canActivate(contextWith(`Bearer ${CRON}`)),
    ).toBe(true);
    expect(
      new ServiceRoleBearerGuard().canActivate(
        contextWith(`Bearer ${SERVICE}`),
      ),
    ).toBe(true);
  });

  it.each(guards)(
    'IFE-65/AZ-053: $label refuses a tenant principal bearer and a bare secret',
    ({ make, env }) => {
      const own = env === 'CRON_SECRET' ? CRON : SERVICE;
      for (const header of [
        `Bearer ${PRINCIPAL_JWT}`,
        own,
        `bearer ${own}`,
        `Bearer ${own} `,
        `Bearer ${own}${own}`,
      ]) {
        expect(() => make().canActivate(contextWith(header))).toThrow(
          UnauthorizedException,
        );
      }
    },
  );
});

describe('IFE-65: an unset or empty configured secret fails closed', () => {
  beforeEach(() => {
    process.env.CRON_SECRET = CRON;
    process.env.SUPABASE_SERVICE_ROLE_KEY = SERVICE;
  });

  for (const configured of [undefined, '']) {
    it.each(guards)(
      `IFE-65: $label with ${configured === undefined ? 'unset' : 'empty'} secret refuses empty, bare and other bearers`,
      ({ make, env }) => {
        setEnv(env, configured);
        for (const header of [
          undefined,
          '',
          'Bearer ',
          'Bearer',
          `Bearer ${env === 'CRON_SECRET' ? SERVICE : CRON}`,
        ]) {
          expect(() => make().canActivate(contextWith(header))).toThrow(
            UnauthorizedException,
          );
        }
      },
    );
  }
});

describe('IFE-65: comparisons are constant-time', () => {
  it.each(guards)(
    'IFE-65: $label decides a same-length wrong bearer through timingSafeEqual',
    ({ make }) => {
      process.env.CRON_SECRET = CRON;
      process.env.SUPABASE_SERVICE_ROLE_KEY = CRON;
      timingSafeEqualMock.mockClear();
      expect(() =>
        make().canActivate(contextWith(`Bearer ${CRON_SAME_LENGTH_WRONG}`)),
      ).toThrow(UnauthorizedException);
      expect(timingSafeEqualMock).toHaveBeenCalled();
    },
  );
});
