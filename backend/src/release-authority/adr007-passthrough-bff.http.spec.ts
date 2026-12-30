/** INV-AUTHZ-043 / P8: real decorated controllers, real gate/fence over HTTP.
 * Provider, session lifecycle/store and authority snapshots are test doubles;
 * this proves response ownership, not provider authentication or release readiness.
 */
import { Logger, ValidationPipe, type INestApplication } from '@nestjs/common';
import { RESPONSE_PASSTHROUGH_METADATA } from '@nestjs/common/constants';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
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
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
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
  userId: 'TEST-private-account',
  tenant_id: null,
  role: 'authenticated',
  mustChangePassword: false,
};
const issued = () => ({
  handle: crypto.createHandle().handle,
  principal,
  absoluteExpiresAt: new Date(Date.now() + 3600_000),
});

function cookies(res: { headers: Record<string, unknown> }): string[] {
  const values = res.headers['set-cookie'];
  if (!Array.isArray(values)) throw new Error('Set-Cookie missing');
  return values.map(String);
}

function answer(
  res: { body: unknown; headers: Record<string, unknown> },
  handle: string,
) {
  expect(res.body).toEqual({
    subjectReference: subjectReference.of(principal.userId),
    csrfToken: policy.csrfToken(handle),
  });
  expect(cookies(res)).toHaveLength(1);
  expect(cookies(res)[0]).toMatch(
    /^__Host-bp_session=[A-Za-z0-9_.-]+; Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=\d+; Expires=[^;]+$/,
  );
  expect(res.headers['cache-control']).toBe('private, no-store');
  expect(JSON.stringify(res.body)).not.toMatch(
    /TEST-private-account|accessToken|refreshToken|tenant|role|assurance/,
  );
}

describe('INV-AUTHZ-043 production-mode real BFF passthrough HTTP', () => {
  const env = { ...process.env };
  const authority = passthroughAuthority([BffWebSessionController]);
  const lifecycle = {
    passwordLogin: jest.fn(async () => issued()),
    refresh: jest.fn(async () => issued()),
    logout: jest.fn(async () => undefined),
  };
  let app: INestApplication;
  let signals: jest.SpyInstance;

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
              configVersion: 'TEST',
            }),
            release: async () => undefined,
          },
        },
        {
          provide: BFF_WEB_SESSION_RUNTIME,
          useValue: { policy, subjectReference, lifecycle, idleMs: 900_000 },
        },
        { provide: ReleaseAuthorityStore, useValue: authority.store },
        { provide: RELEASE_AUTHORITY_BOOT, useValue: authority.boot },
        ReleaseAuthorityGate,
        { provide: RELEASE_AUTHORITY_GATE, useExisting: ReleaseAuthorityGate },
        { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
        { provide: APP_GUARD, useClass: BffIntakeGate },
        {
          provide: APP_INTERCEPTOR,
          useClass: ReleaseAuthorityFenceInterceptor,
        },
      ],
    })
      .overrideGuard(PasswordLoginBudgetGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
    );
    await app.init();
  });
  afterAll(async () => {
    await app?.close();
    signals.mockRestore();
    process.env = env;
  });
  beforeEach(() => {
    authority.setBound(4096);
    jest.clearAllMocks();
  });

  it('pins the real login per-method Nest passthrough metadata to exactly true', () => {
    expect(
      Reflect.getMetadata(
        RESPONSE_PASSTHROUGH_METADATA,
        BffWebSessionController,
        'login',
      ),
    ).toBe(true);
  });

  it('admits login, refresh and logout with opaque JSON, cookie flags and session-bound CSRF', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/web-session/login')
      .set(browser)
      .send({ email: 'staff@example.org', password: 'TEST-password' })
      .expect(200);
    const handle = cookies(login)[0]
      .split(';')[0]
      .slice(`${BFF_COOKIE}=`.length);
    answer(login, handle);
    const headers = {
      ...browser,
      Cookie: `${BFF_COOKIE}=${handle}`,
      'X-BP-CSRF': policy.csrfToken(handle),
    };
    await request(app.getHttpServer())
      .post('/api/v1/auth/web-session/refresh')
      .set({ ...headers, 'X-BP-CSRF': 'A'.repeat(43) })
      .expect(403);
    expect(lifecycle.refresh).not.toHaveBeenCalled();
    const refreshed = await request(app.getHttpServer())
      .post('/api/v1/auth/web-session/refresh')
      .set(headers)
      .expect(200);
    const next = cookies(refreshed)[0]
      .split(';')[0]
      .slice(`${BFF_COOKIE}=`.length);
    expect(next).not.toBe(handle);
    answer(refreshed, next);
    const loggedOut = await request(app.getHttpServer())
      .post('/api/v1/auth/web-session/logout')
      .set({
        ...browser,
        Cookie: `${BFF_COOKIE}=${next}`,
        'X-BP-CSRF': policy.csrfToken(next),
      })
      .expect(204);
    expect(loggedOut.text).toBe('');
    expect(cookies(loggedOut)[0]).toBe(policy.clearCookie());
    expect(lifecycle.logout).toHaveBeenCalledWith(next);
    expect(signals).not.toHaveBeenCalled();
  });

  it('refuses oversized encoded response with RESPONSE_BOUND_EXCEEDED', async () => {
    authority.setBound(8);
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/web-session/login')
      .set(browser)
      .send({ email: 'staff@example.org', password: 'TEST-password' })
      .expect(503);
    expect(res.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    expect(signals).toHaveBeenCalledWith(
      'release_authority_denied_total{reason=RESPONSE_BOUND_EXCEEDED}',
    );
    expect(res.text).not.toContain(subjectReference.of(principal.userId));
    // #909 review P2: issueSession() stages the session cookie before the
    // body is encoded; a refused response must not deliver that session.
    expect(lifecycle.passwordLogin).toHaveBeenCalledTimes(1);
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('a refused refresh delivers neither the rotated session cookie nor a body', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/web-session/login')
      .set(browser)
      .send({ email: 'staff@example.org', password: 'TEST-password' })
      .expect(200);
    const handle = cookies(login)[0]
      .split(';')[0]
      .slice(`${BFF_COOKIE}=`.length);
    authority.setBound(8);
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/web-session/refresh')
      .set({
        ...browser,
        Cookie: `${BFF_COOKIE}=${handle}`,
        'X-BP-CSRF': policy.csrfToken(handle),
      })
      .expect(503);
    expect(lifecycle.refresh).toHaveBeenCalledTimes(1);
    expect(res.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('refuses undeclared passthrough response bounds before lifecycle effects', async () => {
    authority.setBound(null);
    await request(app.getHttpServer())
      .post('/api/v1/auth/web-session/login')
      .set(browser)
      .send({ email: 'staff@example.org', password: 'TEST-password' })
      .expect(503);
    expect(lifecycle.passwordLogin).not.toHaveBeenCalled();
    expect(signals).toHaveBeenCalledWith(
      'release_authority_denied_total{reason=RESPONSE_UNBOUNDED}',
    );
  });
});
