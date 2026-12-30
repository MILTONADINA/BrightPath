/** INV-SEC-236 production response-chain sweep, NOT prerequisite activation proof.
 * Real controllers/gate/fence/intake; synthetic signed PUBLICATION admission
 * adapters and ceremony/store doubles deliberately isolate response ownership.
 */
import { type INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { BffIntakeGate } from '../auth/bff-intake.gate';
import { BFF_COOKIE, BffHttpPolicy } from '../auth/bff-http-policy.helper';
import { BffSessionCrypto } from '../auth/bff-session-crypto.helper';
import { BFF_WEB_SESSION_RUNTIME } from '../auth/bff-web-session.runtime';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ElevationCeremonyController } from '../auth/web-ceremonies/elevation-ceremony.controller';
import { BffMfaChallengeController } from '../auth/web-ceremonies/bff-mfa-challenge.controller';
import { WebSessionMfaCeremonyController } from '../auth/web-ceremonies/mfa-ceremony.controller';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.runtime';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { SentryService } from '../common/monitoring/sentry.service';
import { RecoveryCeremonyController } from '../auth/web-ceremonies/recovery-ceremony.controller';
import {
  IDENTITY_OPAQUE_MESSAGE,
  LINK_COMPLETED_MESSAGE,
} from '../auth/web-ceremonies/ceremony-catalogue';
import { productionInterceptors } from './production-response-chain.spec-helper';
import { ReleaseAuthorityFenceInterceptor } from './release-authority-fence.interceptor';
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
} from './release-authority-gate.helper';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { passthroughAuthority } from './testing/passthrough-http.fixtures';

const controllers = [
  ElevationCeremonyController,
  RecoveryCeremonyController,
  BffMfaChallengeController,
  WebSessionMfaCeremonyController,
];
const origin = 'https://portal.example.org';
const crypto = new BffSessionCrypto('test', [
  {
    id: 'test',
    handleKey: Buffer.alloc(32, 21),
    encryptionKey: Buffer.alloc(32, 22),
  },
]);
const handle = crypto.createHandle().handle;
const policy = new BffHttpPolicy(origin, 3600, crypto);
const principal = {
  userId: 'TEST-private-account',
  tenant_id: null,
  role: 'authenticated',
};
const factor = '10000000-0000-4000-8000-000000000001';
const expiresAt = new Date('2027-01-01T00:00:00Z');
const enrollment = {
  factorRef: factor,
  otpauthUri: 'otpauth://totp/TEST-fixture',
  expiresAt,
};
const completed = {
  token: 'A'.repeat(43),
  new_password: 'test-password',
  intent_id: factor,
};
const paths = [
  [
    'post',
    '/auth/web-session/recovery/start',
    { email: 'operator@example.org' },
    { message: IDENTITY_OPAQUE_MESSAGE },
  ],
  [
    'post',
    '/auth/web-session/recovery/complete',
    completed,
    { message: LINK_COMPLETED_MESSAGE },
  ],
  [
    'post',
    '/auth/web-session/elevate',
    {
      purpose: 'PLATFORM_RELEASE_CONTROL',
      password: 'TEST-password',
      factor_ref: factor,
      code: '123456',
    },
    {
      purpose: 'PLATFORM_RELEASE_CONTROL',
      expires_at: expiresAt.toISOString(),
    },
  ],
  ['get', '/auth/web-session/mfa/factors', {}, [{ factor_ref: factor }]],
  [
    'post',
    '/auth/web-session/mfa/challenge',
    { factor_ref: factor, code: '123456' },
    { status: 'VERIFIED' },
  ],
  [
    'post',
    '/auth/web-session/mfa/enroll',
    { intent_id: factor },
    {
      factor_ref: factor,
      otpauth_uri: enrollment.otpauthUri,
      expires_at: expiresAt.toISOString(),
    },
  ],
  [
    'post',
    '/auth/web-session/mfa/replace',
    { factor_ref: factor, intent_id: factor },
    {
      factor_ref: factor,
      otpauth_uri: enrollment.otpauthUri,
      expires_at: expiresAt.toISOString(),
    },
  ],
  [
    'post',
    '/auth/web-session/mfa/verify',
    { factor_ref: factor, code: '123456' },
    { status: 'VERIFIED', sessions_revoked: false },
  ],
] as const;

describe('INV-SEC-236 production global-chain recovery, setup, elevation and MFA response shapes', () => {
  const env = { ...process.env };
  let app: INestApplication;
  const completeCeremony = jest.fn(async () => undefined);
  beforeAll(async () => {
    process.env.NODE_ENV = 'production';
    const authority = passthroughAuthority(controllers, true);
    const module = await Test.createTestingModule({
      controllers,
      providers: [
        { provide: ReleaseAuthorityStore, useValue: authority.store },
        { provide: RELEASE_AUTHORITY_BOOT, useValue: authority.boot },
        ReleaseAuthorityGate,
        { provide: RELEASE_AUTHORITY_GATE, useExisting: ReleaseAuthorityGate },
        { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
        { provide: APP_GUARD, useClass: BffIntakeGate },
        ReleaseAuthorityFenceInterceptor,
        {
          provide: SentryService,
          useValue: {
            setUser: () => undefined,
            clearUser: () => undefined,
            captureException: () => undefined,
          },
        },
        ...productionInterceptors(),
        {
          provide: BFF_WEB_SESSION_RUNTIME,
          useValue: {
            policy,
            authenticator: { authenticate: async () => principal },
          },
        },
        {
          provide: WEB_CEREMONIES_RUNTIME,
          useValue: {
            policy,
            context: {
              policy,
              crypto,
              store: {
                load: async () => ({
                  binding: {
                    userId: principal.userId,
                    tenantId: null,
                    sessionId: 'TEST-session',
                    generation: 0,
                  },
                }),
              },
            },
            recovery: {
              startRecovery: async () => undefined,
              complete: completeCeremony,
            },
            elevation: { elevate: async () => ({ expiresAt }) },
            mfa: {
              factors: async () => [{ factor_ref: factor }],
              challenge: async () => undefined,
              enroll: async () => enrollment,
              replace: async () => enrollment,
              verify: async () => ({
                status: 'VERIFIED',
                sessionsRevoked: false,
              }),
            },
          },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1');
    await app.init();
  });
  afterAll(async () => {
    await app?.close();
    process.env = env;
  });
  it.each(paths)(
    'admits bounded %s %s through the real decorated handler',
    async (method, path, body, expected) => {
      const res = await request(app.getHttpServer())
        [method](`/api/v1${path}`)
        .set({
          Origin: origin,
          'Sec-Fetch-Site': 'same-origin',
          'Sec-Fetch-Mode': 'cors',
          'Sec-Fetch-Dest': 'empty',
          Cookie: `${BFF_COOKIE}=${handle}`,
          'X-BP-CSRF': policy.csrfToken(handle),
        })
        .send(body)
        .expect(path.endsWith('/recovery/start') ? 202 : 200);
      expect(res.body).toEqual({
        success: true,
        data: expected,
        meta: {
          timestamp: expect.any(String),
          ...(Array.isArray(expected) ? { count: expected.length } : {}),
        },
      });
      expect(res.text).not.toMatch(/logger|options|stream/);
      if (!path.includes('/recovery/') && !path.includes('/setup/'))
        expect(res.headers['cache-control']).toBe('private, no-store');
      expect(res.headers['set-cookie']).toBeUndefined();
    },
  );
  // Setup is a catalogued Amendment 5 pre-principal operation (auth.bff.setup_complete): only a
  // trusted signed PUBLICATION manifest admits it (INV-AUTHZ-170). The synthetic passthrough never
  // overrides a real definition, so here the production chain must refuse it before the handler.
  it('refuses unadmitted post /auth/web-session/setup/complete before the handler (INV-AUTHZ-170)', async () => {
    const callsBefore = completeCeremony.mock.calls.length;
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/web-session/setup/complete')
      .set({
        Origin: origin,
        'Sec-Fetch-Site': 'same-origin',
        'Sec-Fetch-Mode': 'cors',
        'Sec-Fetch-Dest': 'empty',
        Cookie: `${BFF_COOKIE}=${handle}`,
        'X-BP-CSRF': policy.csrfToken(handle),
      })
      .send(completed)
      .expect(503);
    expect(res.body).toEqual({
      statusCode: 503,
      error: 'Service Unavailable',
      code: 'RELEASE_AUTHORITY_UNAVAILABLE',
      message:
        'This BrightPath release is not authorized to serve product traffic.',
    });
    expect(res.text).not.toMatch(/logger|options|stream/);
    expect(res.headers['set-cookie']).toBeUndefined();
    expect(completeCeremony.mock.calls.length).toBe(callsBefore);
  });
});
