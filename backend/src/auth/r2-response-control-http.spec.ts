import { Logger } from '@nestjs/common';

let configurationEnv: NodeJS.ProcessEnv;
beforeEach(() => {
  configurationEnv = { ...process.env };
  Object.assign(process.env, {
    TRUST_PROXY_HOPS: '0',
    API_PUBLIC_URL: 'https://api.example.test',
  });
});
afterEach(() => {
  process.env = configurationEnv;
});
import request from 'supertest';
import {
  ACCOUNT_ID,
  EMAIL,
  ORIGIN,
  PASSWORD,
  REFRESH_SECRET,
  buildApp,
  call,
  healthy,
  seen,
} from './adr007-preprincipal-503.spec-helper';

const CONTROL = 'BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001';
const browser = {
  Origin: ORIGIN,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};

describe(CONTROL, () => {
  afterEach(() => jest.restoreAllMocks());

  it.each([1, 1024])(
    'BP-GLOBAL-AC-001 password length boundary %s reaches the provider unchanged',
    async (length) => {
      const providerLog: string[] = [];
      const app = await buildApp({ ...healthy, providerLog });
      try {
        const password = 'x'.repeat(length);
        const res = await request(app.getHttpServer())
          .post('/api/v1/auth/web-session/login')
          .set(browser)
          .send({ email: EMAIL, password });
        expect(res.status).toBe(200);
        expect(providerLog).toHaveLength(1);
        expect(JSON.parse(providerLog[0])).toMatchObject({ password });
      } finally {
        await app.close();
      }
    },
  );

  it.each(['refresh', 'logout'] as const)(
    'BP-GLOBAL-AC-002 %s refuses malformed cookie before any provider or storage effect',
    async (route) => {
      const query = jest.fn(healthy.query);
      const providerLog: string[] = [];
      const app = await buildApp({ ...healthy, query, providerLog });
      try {
        const res = await request(app.getHttpServer())
          .post(`/api/v1/auth/web-session/${route}`)
          .set({
            ...browser,
            Cookie: '__Host-bp_session=malformed',
            'X-BP-CSRF': 'malformed',
          });
        expect(res.status).toBe(403);
        expect(query).not.toHaveBeenCalled();
        expect(providerLog).toEqual([]);
        expect(res.headers['set-cookie']).toBeUndefined();
        expect(res.text).not.toContain(REFRESH_SECRET);
      } finally {
        await app.close();
      }
    },
  );

  it.each(['login', 'refresh', 'logout'] as const)(
    'BP-GLOBAL-AC-001 %s exposes only the permitted success payload (logout is empty)',
    async (route) => {
      const app = await buildApp(healthy);
      try {
        const res = await call(app, route, healthy);
        expect(res.status).toBe(route === 'logout' ? 204 : 200);
        if (route === 'logout') expect(res.text).toBe('');
        else {
          expect(Object.keys(res.body).sort()).toEqual([
            'csrfToken',
            'subjectReference',
          ]);
          expect(res.body.subjectReference).toMatch(/^[A-Za-z0-9_-]{43}$/);
          expect(res.body.csrfToken).toEqual(expect.any(String));
        }
      } finally {
        await app.close();
      }
    },
  );

  it.each([
    {},
    { email: EMAIL, password: '' },
    { email: EMAIL, password: 'x'.repeat(1025) },
    { email: ['unsupported'], password: PASSWORD },
    { email: "' OR 1=1 --", password: PASSWORD },
    { email: EMAIL, password: PASSWORD, tenantId: 'foreign-tenant' },
  ])(
    'BP-GLOBAL-AC-002 rejects invalid/oversized/hostile login without provider effect: %j',
    async (body) => {
      const providerLog: string[] = [];
      const app = await buildApp({ ...healthy, providerLog });
      try {
        const res = await request(app.getHttpServer())
          .post('/api/v1/auth/web-session/login')
          .set(browser)
          .send(body);
        expect(res.status).toBe(400);
        expect(providerLog).toEqual([]);
        expect(res.headers['set-cookie']).toBeUndefined();
        expect(res.text).not.toContain(PASSWORD);
        expect(res.text).not.toContain(ACCOUNT_ID);
      } finally {
        await app.close();
      }
    },
  );

  /** These answers have no school-date or monetary semantics: the closed
   * success payload is opaque references only, not an N/A owner decision.
   * HTTP Date/Set-Cookie expiry and generic error metadata are NOT covered. */
  it.each(['login', 'refresh', 'logout'] as const)(
    'BP-GLOBAL-AC-006 %s success has no date, money or formatted field',
    async (route) => {
      const app = await buildApp(healthy);
      try {
        const res = await call(app, route, healthy);
        expect(res.status).toBe(route === 'logout' ? 204 : 200);
        expect(Object.keys(res.body).sort()).toEqual(
          route === 'logout' ? [] : ['csrfToken', 'subjectReference'],
        );
      } finally {
        await app.close();
      }
    },
  );

  /** FIRST_SCHOOL_PORTAL_V1 enables English UI, not a fixed country locale.
   * These are synthetic onboarding candidates, NOT activated school locales. */
  it.each(['en-KE', 'en-NG', 'en-ZA'])(
    'BP-GLOBAL-AC-009 %s Accept-Language adds no locale-dependent success fields',
    async (locale) => {
      const app = await buildApp(healthy);
      try {
        const res = await call(app, 'login', healthy).set(
          'Accept-Language',
          locale,
        );
        expect(res.status).toBe(200);
        expect(Object.keys(res.body).sort()).toEqual([
          'csrfToken',
          'subjectReference',
        ]);
      } finally {
        await app.close();
      }
    },
  );

  it('BP-GLOBAL-AC-003 provider refuses unknown, wrong-password and locked-account without token/session disclosure', async () => {
    const answers: unknown[] = [];
    for (const variant of ['unknown', 'wrong-password', 'locked']) {
      const world = {
        ...healthy,
        query: variant === 'unknown' ? async () => [] : healthy.query,
        provider: () =>
          new Response(
            JSON.stringify({
              error: variant === 'locked' ? 'user_banned' : 'invalid_grant',
            }),
            { status: 400 },
          ),
      };
      const app = await buildApp(world);
      try {
        const res = await call(app, 'login', world);
        expect(res.status).toBe(401);
        expect(res.headers['set-cookie']).toBeUndefined();
        for (const secret of [
          PASSWORD,
          REFRESH_SECRET,
          ACCOUNT_ID,
          EMAIL,
          'user_banned',
        ]) {
          expect(res.text).not.toContain(secret);
        }
        expect(res.body.data).toBeNull();
        answers.push(seen(res));
      } finally {
        await app.close();
      }
    }
    expect(answers[1]).toEqual(answers[0]);
    expect(answers[2]).toEqual(answers[0]);
  });

  it.each(['login', 'refresh', 'logout'] as const)(
    'BP-GLOBAL-AC-007 %s success writes no warning telemetry or sensitive body',
    async (route) => {
      const warn = jest.spyOn(Logger.prototype, 'warn');
      const app = await buildApp(healthy);
      try {
        const res = await call(app, route, healthy);
        expect(res.status).toBe(route === 'logout' ? 204 : 200);
        expect(warn).not.toHaveBeenCalled();
        for (const secret of [PASSWORD, REFRESH_SECRET, ACCOUNT_ID, EMAIL]) {
          expect(res.text).not.toContain(secret);
        }
      } finally {
        await app.close();
      }
    },
  );

  it('BP-GLOBAL-AC-011 dependency denial emits one bounded cause without submitted identity', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    const world = { ...healthy, providerDown: true };
    const app = await buildApp(world);
    try {
      const res = await call(app, 'login', world);
      expect(res.status).toBe(503);
      expect(warn).toHaveBeenCalledWith(
        'preprincipal_unavailable cause=identity_provider_unavailable',
      );
      expect(warn).toHaveBeenCalledTimes(1);
    } finally {
      await app.close();
    }
  });
});
