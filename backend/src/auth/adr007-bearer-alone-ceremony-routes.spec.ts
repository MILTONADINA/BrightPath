import { type INestApplication } from '@nestjs/common';

let configurationEnv: NodeJS.ProcessEnv;
beforeAll(() => {
  configurationEnv = { ...process.env };
  Object.assign(process.env, {
    TRUST_PROXY_HOPS: '0',
    API_PUBLIC_URL: 'https://api.example.test',
  });
});
afterAll(() => {
  process.env = configurationEnv;
});
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../app-setup';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { BFF_COOKIE } from './bff-http-policy.helper';
import { BffIntakeGate } from './bff-intake.gate';
import {
  BFF_WEB_SESSION_RUNTIME,
  type BffWebSessionRuntime,
} from './bff-web-session.runtime';
import { ProviderCeremonyController } from './web-ceremonies/provider-ceremony.controller';
import { RecoveryCeremonyController } from './web-ceremonies/recovery-ceremony.controller';
import { WEB_CEREMONIES_RUNTIME } from './web-ceremonies/web-ceremonies.runtime';
import {
  ORIGIN,
  healthy,
  runtimeOf,
  seen,
} from './adr007-preprincipal-503.spec-helper';

/**
 * Review F4 (low): `BffIntakeGate` runs `refuseBearerAlone` for EVERY route in
 * mode `login`, which is the three session routes and also these five:
 * provider start and callback, recovery start and complete, setup complete.
 * ADR-007 section 7 states the Bearer-alone refusal for "any of the three";
 * it admits no id for the ceremonies. The widening is kept on purpose (fail
 * closed: a native Bearer client has no business on a portal-only ceremony,
 * and none calls them), and pinned here so it is a choice, not an accident:
 * a Bearer token and no portal cookie is the registered 503 on each of the
 * five; a request with no credential or with the cookie is answered as
 * before. Real BffIntakeGate, real controllers, real shipped filter.
 */
const ROUTES = [
  ['provider start', '/api/v1/auth/web-session/provider/start'],
  ['provider callback', '/api/v1/auth/web-session/provider/callback'],
  ['recovery start', '/api/v1/auth/web-session/recovery/start'],
  ['recovery complete', '/api/v1/auth/web-session/recovery/complete'],
  ['setup complete', '/api/v1/auth/web-session/setup/complete'],
] as const;
const BROWSER = {
  Origin: ORIGIN,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};
const BEARER = { Authorization: 'Bearer a.b.c' };

describe('a Bearer token and no portal cookie on the five ceremony routes (review F4)', () => {
  let app: INestApplication;
  const runtime: BffWebSessionRuntime = runtimeOf(healthy);

  beforeAll(async () => {
    const ref = await Test.createTestingModule({
      controllers: [ProviderCeremonyController, RecoveryCeremonyController],
      providers: [
        { provide: APP_GUARD, useClass: BffIntakeGate },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
        { provide: BFF_WEB_SESSION_RUNTIME, useValue: runtime },
        { provide: WEB_CEREMONIES_RUNTIME, useValue: null },
      ],
    }).compile();
    app = ref.createNestApplication({ logger: false });
    configureApp(app, { skipCors: true });
    await app.init();
  });
  afterAll(async () => {
    await app.close();
  });

  const post = (path: string, headers: Record<string, string>) =>
    request(app.getHttpServer() as Parameters<typeof request>[0])
      .post(path)
      .set(headers)
      .send({});

  describe.each(ROUTES)('%s', (_name, path) => {
    it.each([
      ['with Origin and Fetch Metadata', { ...BROWSER, ...BEARER }],
      ['without Origin or Fetch Metadata', { ...BEARER }],
    ])('Bearer alone %s: the registered 503, no Set-Cookie', async (_n, h) => {
      const res = await post(path, h);
      expect(res.status).toBe(503);
      expect(res.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
      expect(res.headers['set-cookie']).toBeUndefined();
    });

    it('Bearer alone answers byte-identically on all five routes', async () => {
      const answers = await Promise.all(
        ROUTES.map(async ([, p]) => seen(await post(p, { ...BEARER }))),
      );
      expect(answers).toEqual(answers.map(() => answers[0]));
    });

    it('cookie plus Bearer stays the ambiguous 403', async () => {
      const res = await post(path, {
        ...BEARER,
        Cookie: `${BFF_COOKIE}=whatever`,
      });
      expect(res.status).toBe(403);
      expect(res.body.error.message).toBe('Ambiguous credentials');
    });

    it('a cookieless request without Origin is the 403 of the anonymous proof (unchanged)', async () => {
      const res = await post(path, {});
      expect(res.status).toBe(403);
      expect(res.body.error.message).toBe('Web session request refused');
    });

    it('a cookieless request with Origin and Fetch Metadata passes the gate to the handler (unchanged: 400 from validation)', async () => {
      const res = await post(path, { ...BROWSER });
      expect([res.status, res.body.error.code]).toEqual([
        400,
        expect.not.stringMatching(/RELEASE_AUTHORITY_UNAVAILABLE/),
      ]);
    });

    it('a request with the portal cookie and no Bearer is the 403 of the anonymous proof, not the 503 (unchanged)', async () => {
      const res = await post(path, {
        ...BROWSER,
        Cookie: `${BFF_COOKIE}=${'a'.repeat(43)}`,
      });
      expect(res.status).toBe(403);
      expect(res.body.error.message).toBe('Web session request refused');
    });
  });
});
