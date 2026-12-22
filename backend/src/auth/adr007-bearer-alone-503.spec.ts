import request from 'supertest';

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
import { BFF_COOKIE } from './bff-http-policy.helper';
import {
  buildApp,
  seen,
  withWorld,
  EMAIL,
  PASSWORD,
  ORIGIN,
  type Route,
} from './adr007-preprincipal-503.spec-helper';

/**
 * ADR-007 lines 792-797: "A request to any of the three that carries both the
 * portal cookie and a Bearer token is refused as ambiguous first, before any
 * other channel check (ADR-005)." and "A request to any of the three that
 * carries a Bearer token and no portal cookie is denied at stage two, before
 * the handler, with the registered 503 (AC-006)."
 *
 * Order proved here through the real guard chain (BffIntakeGate, then the
 * surface CredentialChannelGuard, then the handler): ambiguous first; Bearer
 * alone second, with the registered refusal byte for byte whatever else the
 * request lacks; only then the intake and CSRF checks of cookie requests.
 */
const ROUTES = ['login', 'refresh', 'logout'] as const;
const BROWSER = {
  Origin: ORIGIN,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};
const BEARER = { Authorization: 'Bearer a.b.c' };

type Shape = readonly [string, Record<string, string>, unknown];
const SHAPES: readonly Shape[] = [
  ['with Origin and Fetch Metadata', BROWSER, {}],
  ['without Origin or Fetch Metadata', {}, {}],
  ['with a foreign Origin', { Origin: 'https://evil.example' }, {}],
  ['without a CSRF token', { ...BROWSER }, {}],
  ['with a malformed body', {}, { email: 42, password: ['x'], junk: true }],
  ['with a credential-shaped body', {}, { email: EMAIL, password: PASSWORD }],
];

async function post(
  route: Route,
  headers: Record<string, string>,
  body: unknown,
  patch: Parameters<typeof withWorld>[0] = {},
): Promise<request.Response> {
  const app = await buildApp(withWorld(patch));
  try {
    return await request(app.getHttpServer() as Parameters<typeof request>[0])
      .post(`/api/v1/auth/web-session/${route}`)
      .set(headers)
      .send(body as object);
  } finally {
    await app.close();
  }
}

describe('a Bearer token and no portal cookie answers the registered 503 (ADR-007 AC-006)', () => {
  describe.each(ROUTES)('%s', (route) => {
    let reference: unknown;
    beforeAll(async () => {
      reference = seen(await post(route, {}, {}, { fault: 'authority' }));
    });

    it('the reference is the registered 503 of the stage-one gate', () => {
      expect(reference).toMatchObject({
        status: 503,
        error: { code: 'RELEASE_AUTHORITY_UNAVAILABLE' },
      });
    });

    it.each(SHAPES)('%s', async (_name, headers, body) => {
      const res = await post(route, { ...headers, ...BEARER }, body);
      expect(res.headers['set-cookie']).toBeUndefined();
      expect(seen(res)).toEqual(reference);
    });
  });
});

describe('a portal cookie with a Bearer token is refused as ambiguous first', () => {
  it.each(ROUTES)('%s', async (route) => {
    const res = await post(
      route,
      {
        Cookie: `${BFF_COOKIE}=whatever`,
        ...BEARER,
      },
      {},
    );
    expect(res.status).toBe(403);
    expect((res.body as { error: { message: string } }).error.message).toBe(
      'Ambiguous credentials',
    );
  });
});

describe('cookie requests keep the intake and CSRF checks', () => {
  it.each(['refresh', 'logout'] as const)(
    '%s without a CSRF token is still refused',
    async (route) => {
      const res = await post(
        route,
        { ...BROWSER, Cookie: `${BFF_COOKIE}=${'a'.repeat(43)}` },
        {},
      );
      expect(res.status).toBe(403);
    },
  );

  it('login without Origin is still refused when no Bearer token is sent', async () => {
    const res = await post('login', {}, { email: EMAIL, password: PASSWORD });
    expect(res.status).toBe(403);
  });

  it.each(['refresh', 'logout'] as const)(
    '%s with no credential at all is still 401',
    async (route) => {
      const res = await post(route, BROWSER, {});
      expect(res.status).toBe(401);
    },
  );
});
