/**
 * INV-SEC-236 / rehearsal F03. Real production BFF handlers, intake, gate and
 * global response registrations. Provider/session and authority storage are
 * doubles: this is wire-contract evidence, not a live sign-in or activation.
 * INV-VERIFY-024-TOPOLOGY: read AppModule's fence registration without importing
 * ConfigModule.forRoot (which would read local environment files).
 */
import {
  Logger,
  type CallHandler,
  type INestApplication,
} from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { map } from 'rxjs';

import request = require('supertest');
import { BffWebSessionController } from '../auth/bff-web-session.controller';
import { BFF_WEB_SESSION_RUNTIME } from '../auth/bff-web-session.runtime';
import { BffSessionCrypto } from '../auth/bff-session-crypto.helper';
import { BFF_COOKIE, BffHttpPolicy } from '../auth/bff-http-policy.helper';
import { BffIntakeGate } from '../auth/bff-intake.gate';
import {
  BffSubjectReference,
  BFF_SUBJECT_REFERENCE_ENV,
} from '../auth/bff-subject-reference.helper';
import { PasswordLoginBudgetGuard } from '../auth-ceremonies/password-login-budget.guard';
import { AbuseBudgetService } from '../common/abuse-budget/abuse-budget.service';

import { SentryService } from '../common/monitoring/sentry.service';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { productionInterceptors } from './production-response-chain.spec-helper';
import { ReleaseAuthorityFenceInterceptor } from './release-authority-fence.interceptor';
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
} from './release-authority-gate.helper';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { passthroughAuthority } from './testing/passthrough-http.fixtures';

const origin = 'https://portal.example.org';
const browser = {
  Origin: origin,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};
const crypto = new BffSessionCrypto('test', [
  {
    id: 'test',
    handleKey: Buffer.alloc(32, 11),
    encryptionKey: Buffer.alloc(32, 12),
  },
]);
const policy = new BffHttpPolicy(origin, 3600, crypto);
const subjectReference = BffSubjectReference.fromEnv({
  [BFF_SUBJECT_REFERENCE_ENV.key]: Buffer.alloc(32, 13).toString('base64url'),
});
const principal = {
  userId: 'test-operator',
  tenant_id: null,
  role: 'authenticated',
  mustChangePassword: false,
};
const issued = () => ({
  handle: crypto.createHandle().handle,
  principal,
  absoluteExpiresAt: new Date(Date.now() + 3600_000),
});

function cookieOf(res: { headers: Record<string, unknown> }): string {
  const values = res.headers['set-cookie'];
  if (!Array.isArray(values) || typeof values[0] !== 'string')
    throw new Error('Session cookie missing');
  expect(values).toHaveLength(1);
  expect(values[0]).toMatch(/; Path=\/; Secure; HttpOnly; SameSite=Lax;/);
  return values[0].split(';')[0];
}

function assertSession(res: {
  body: unknown;
  headers: Record<string, unknown>;
}): string {
  const cookie = cookieOf(res);
  const handle = cookie.slice(`${BFF_COOKIE}=`.length);
  expect(res.body).toEqual({
    success: true,
    data: {
      subjectReference: subjectReference.of(principal.userId),
      csrfToken: policy.csrfToken(handle),
    },
    meta: { timestamp: expect.any(String) },
  });
  expect(res.headers['content-type']).toContain('application/json');
  expect(res.headers['cache-control']).toBe('private, no-store');
  expect(JSON.stringify(res.body)).not.toMatch(
    /logger|options|stream|accessToken|refreshToken|test-operator/,
  );
  return cookie;
}

const headers = (cookie: string) => ({
  ...browser,
  Cookie: cookie,
  'X-BP-CSRF': policy.csrfToken(cookie.slice(`${BFF_COOKIE}=`.length)),
});

describe('INV-SEC-236 production global-chain BFF response contract', () => {
  const env = { ...process.env };
  const authority = passthroughAuthority([BffWebSessionController]);
  const lifecycle = {
    passwordLogin: jest.fn(async () => issued()),
    refresh: jest.fn(async () => issued()),
    logout: jest.fn(async () => undefined),
  };
  let app: INestApplication;
  let signals: jest.SpyInstance;
  let overLimitBody = false;

  beforeAll(async () => {
    process.env.NODE_ENV = 'production';
    signals = jest.spyOn(Logger.prototype, 'warn');
    const module = await Test.createTestingModule({
      controllers: [BffWebSessionController],
      providers: [
        {
          provide: AbuseBudgetService,
          useValue: {
            reserve: async () => ({
              allowed: true,
              suppressAmplification: false,
              configVersion: 'test',
            }),
            release: async () => undefined,
          },
        },
        {
          provide: BFF_WEB_SESSION_RUNTIME,
          useValue: { policy, subjectReference, lifecycle, idleMs: 900_000 },
        },
        {
          provide: SentryService,
          useValue: {
            setUser: () => undefined,
            clearUser: () => undefined,
            captureException: () => undefined,
          },
        },
        { provide: ReleaseAuthorityStore, useValue: authority.store },
        { provide: RELEASE_AUTHORITY_BOOT, useValue: authority.boot },
        ReleaseAuthorityGate,
        ReleaseAuthorityFenceInterceptor,
        { provide: RELEASE_AUTHORITY_GATE, useExisting: ReleaseAuthorityGate },
        { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
        { provide: APP_GUARD, useClass: BffIntakeGate },
        ...productionInterceptors(),
        {
          provide: APP_INTERCEPTOR,
          useValue: {
            intercept: (_context: unknown, next: CallHandler) =>
              next
                .handle()
                .pipe(
                  map((value: unknown) =>
                    overLimitBody ? { body: 'over-limit' } : value,
                  ),
                ),
          },
        },
      ],
    })
      .overrideGuard(PasswordLoginBudgetGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1');
    await app.init();
  });
  afterAll(async () => {
    await app?.close();
    signals.mockRestore();
    process.env = env;
  });
  beforeEach(() => {
    authority.setBound(4096);
    overLimitBody = false;
    jest.clearAllMocks();
  });

  const login = () =>
    request(app.getHttpServer())
      .post('/api/v1/auth/web-session/login')
      .set(browser)
      .send({ email: 'operator@example.org', password: 'test-password' })
      .expect(200);

  it('login returns session-bound CSRF, not serialized StreamableFile internals', async () => {
    assertSession(await login());
  });

  it('bounds the final envelope, not just the smaller session payload, and discards its cookie', async () => {
    // The raw two-field session payload is 124 bytes; the envelope exceeds 160.
    authority.setBound(160);
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/web-session/login')
      .set(browser)
      .send({ email: 'operator@example.org', password: 'test-password' })
      .expect(503);
    expect(res.headers['set-cookie']).toBeUndefined();
    expect(signals).toHaveBeenCalledWith(
      'release_authority_denied_total{reason=RESPONSE_BOUND_EXCEEDED}',
    );
    expect(res.text).not.toMatch(/csrfToken|subjectReference|logger|stream/);
  });

  it('refresh preserves the same session contract and logout remains bodyless', async () => {
    const first = cookieOf(await login());
    const refreshed = await request(app.getHttpServer())
      .post('/api/v1/auth/web-session/refresh')
      .set(headers(first))
      .expect(200);
    const next = assertSession(refreshed);
    expect(next).not.toBe(first);
    const out = await request(app.getHttpServer())
      .post('/api/v1/auth/web-session/logout')
      .set(headers(next))
      .expect(204);
    expect(out.text).toBe('');
    expect(out.headers['set-cookie']).toEqual([policy.clearCookie()]);
    expect(lifecycle.logout).toHaveBeenCalledWith(
      next.slice(`${BFF_COOKIE}=`.length),
    );
  });

  it('bodyless logout at the minimum valid bound returns 204 with its clearing cookie', async () => {
    const cookie = cookieOf(await login());
    authority.setBound(1, 1);
    const out = await request(app.getHttpServer())
      .post('/api/v1/auth/web-session/logout')
      .set(headers(cookie));
    // Log only closed diagnostics, never the session handle or CSRF value.
    console.log(
      `F03_MIN_LOGOUT status=${out.status} logout_calls=${lifecycle.logout.mock.calls.length} clear_cookie=${out.headers['set-cookie']?.[0] === policy.clearCookie()}`,
    );
    expect(out.status).toBe(204);
    expect(out.text).toBe('');
    expect(out.headers['set-cookie']).toEqual([policy.clearCookie()]);
    expect(lifecycle.logout).toHaveBeenCalledTimes(1);
    expect(lifecycle.logout).toHaveBeenCalledWith(
      cookie.slice(`${BFF_COOKIE}=`.length),
    );
    expect(signals).not.toHaveBeenCalledWith(
      'release_authority_denied_total{reason=RESPONSE_BOUND_EXCEEDED}',
    );
  });

  it('logout with an over-limit response still refuses and discards the clearing cookie', async () => {
    const cookie = cookieOf(await login());
    // The inner test interceptor supplies a defective nonempty result after
    // the real logout lifecycle, retaining the real route and production chain.
    overLimitBody = true;
    authority.setBound(1, 1);
    try {
      const out = await request(app.getHttpServer())
        .post('/api/v1/auth/web-session/logout')
        .set(headers(cookie));
      expect(out.status).toBe(503);
      expect(out.headers['set-cookie']).toBeUndefined();
      expect(lifecycle.logout).toHaveBeenCalledTimes(1);
      expect(signals).toHaveBeenCalledWith(
        'release_authority_denied_total{reason=RESPONSE_BOUND_EXCEEDED}',
      );
    } finally {
      overLimitBody = false;
    }
  });
});
