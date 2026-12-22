import request from 'supertest';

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
import { ForbiddenException } from '@nestjs/common';
import { BFF_COOKIE } from './bff-http-policy.helper';
import { assertUnambiguousCredentials } from './bff-intake.gate';
import { presentedCredentials } from '../common/guards/credential-channel.guard';
import {
  buildApp,
  withWorld,
  type Route,
  ORIGIN,
} from './adr007-preprincipal-503.spec-helper';

/**
 * Review F5 (low): `assertUnambiguousCredentials` (intake gate) and
 * `presentedCredentials` (channel guard) parsed the cookie and the
 * Authorization header differently, so some shapes were "ambiguous" to one and
 * "cookie only" to the other and the refusal differed in message. Both now
 * answer from ONE predicate, which reads the cookie the way the session policy
 * reads it (`BffHttpPolicy.sessionHandle`: split on ';', trim, name is the
 * text before the first '=' trimmed, no '=' at all is the name itself), and
 * counts any Authorization header as non-cookie credential material.
 * ADR-005 / ADR-007 section 7: cookie plus Bearer is refused as ambiguous
 * first, with one 403 and one message.
 */
const ROUTES = ['login', 'refresh', 'logout'] as const;
const BROWSER = {
  Origin: ORIGIN,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};
const H = 'a'.repeat(43);
// [name, Cookie header, Authorization header, ambiguous?]
const SHAPES: ReadonlyArray<readonly [string, string, string, boolean]> = [
  ['cookie + Bearer', `${BFF_COOKIE}=${H}`, 'Bearer a.b.c', true],
  [
    "cookie name with a space before '=' + Bearer",
    `${BFF_COOKIE} =${H}`,
    'Bearer a.b.c',
    true,
  ],
  ['cookie name with no "=" + Bearer', BFF_COOKIE, 'Bearer a.b.c', true],
  ['cookie + bare "Bearer"', `${BFF_COOKIE}=${H}`, 'Bearer', true],
  ['cookie + Basic', `${BFF_COOKIE}=${H}`, 'Basic dTpw', true],
  [
    'cookie after another cookie + Bearer',
    `a=b; ${BFF_COOKIE}=${H}`,
    'Bearer x',
    true,
  ],
  [
    'cookie name only inside another value + Bearer (no portal cookie)',
    `other=${BFF_COOKIE}=${H}`,
    'Bearer a.b.c',
    false,
  ],
  [
    'a longer cookie name + Bearer (no portal cookie)',
    `x${BFF_COOKIE}=${H}`,
    'Bearer a.b.c',
    false,
  ],
];

describe('one predicate for cookie plus Authorization (review F5)', () => {
  describe('the two call sites agree on every shape', () => {
    it.each(SHAPES)('%s', (_name, cookie, authorization, ambiguous) => {
      const headers = { cookie, authorization };
      const presented = presentedCredentials({ headers });
      expect(presented.sessionCookiePresent && presented.bearerPresent).toBe(
        ambiguous,
      );
      if (ambiguous)
        expect(() => assertUnambiguousCredentials(headers)).toThrow(
          new ForbiddenException('Ambiguous credentials'),
        );
      else expect(() => assertUnambiguousCredentials(headers)).not.toThrow();
    });

    it.each([['Basic dTpw'], [''], ['Bearer x']])(
      'Authorization alone (%j) is not ambiguous',
      (authorization) => {
        expect(() =>
          assertUnambiguousCredentials({ authorization }),
        ).not.toThrow();
      },
    );
  });

  describe.each(ROUTES)('%s over HTTP', (route: Route) => {
    async function post(cookie: string | undefined, authorization: string) {
      const world = withWorld({});
      const app = await buildApp(world);
      try {
        const req = request(
          app.getHttpServer() as Parameters<typeof request>[0],
        )
          .post(`/api/v1/auth/web-session/${route}`)
          .set({ ...BROWSER, Authorization: authorization });
        if (cookie !== undefined) req.set('Cookie', cookie);
        return await req.send({});
      } finally {
        await app.close();
      }
    }

    it.each(SHAPES)('%s', async (_name, cookie, authorization, ambiguous) => {
      const res = await post(cookie, authorization);
      expect(res.status).toBe(ambiguous ? 403 : 503);
      expect(ambiguous ? res.body.error.message : res.body.error.code).toBe(
        ambiguous ? 'Ambiguous credentials' : 'RELEASE_AUTHORITY_UNAVAILABLE',
      );
    });

    it.each([
      ['Basic alone', 'Basic dTpw'],
      ['an empty Authorization alone', ''],
    ])(
      '%s: the registered 503 (no portal cookie)',
      async (_name, authorization) => {
        const res = await post(undefined, authorization);
        expect(res.status).toBe(503);
        expect(res.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
      },
    );
  });
});
