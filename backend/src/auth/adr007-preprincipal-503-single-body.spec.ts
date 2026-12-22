import { ServiceUnavailableException } from '@nestjs/common';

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
import { releaseAuthorityUnavailable } from '../common/guards/release-admission.guard';
import { BffSubjectReference } from './bff-subject-reference.helper';
import {
  CAUSES,
  buildApp,
  call,
  seen,
  withWorld,
  type Route,
} from './adr007-preprincipal-503.spec-helper';

/**
 * Integration claim 6 (verification): every 503 a caller can see from the three
 * pre-principal paths is the one registered refusal, byte-identical, so a
 * caller cannot tell "authority unavailable" from "key missing" (ADR-007
 * section 7: a Bearer-only request to the three "is denied at stage two,
 * before the handler, with the registered 503 (AC-006)"; AC-006 is the
 * no-oracle rule for unadmitted operations).
 *
 * CAUSES (adr007-preprincipal-503.spec-helper.ts) lists each 503 reachable
 * from sign-in, refresh and logout; each is driven through the real guards,
 * the real handler and the shipped exception filter over HTTP and compared,
 * status, headers and body, with the refusal of the stage-one release gate on
 * the same route (the registered refusal, `releaseAuthorityUnavailable()`).
 */
describe('the missing subject-reference key answers the registered 503', () => {
  it('refuses sign-in and refresh with a body byte-identical to releaseAuthorityUnavailable()', () => {
    let thrown: unknown;
    try {
      BffSubjectReference.fromEnv({}).assertConfigured();
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(ServiceUnavailableException);
    const refusal = thrown as ServiceUnavailableException;
    const registered = releaseAuthorityUnavailable();
    expect(refusal.getStatus()).toBe(registered.getStatus());
    expect(JSON.stringify(refusal.getResponse())).toBe(
      JSON.stringify(registered.getResponse()),
    );
  });
});

describe('every 503 of sign-in, refresh and logout is the one registered refusal over HTTP', () => {
  const registered = releaseAuthorityUnavailable().getResponse() as {
    code: string;
    message: string;
  };

  async function answer(
    route: Route,
    patch: Parameters<typeof withWorld>[0],
  ): Promise<ReturnType<typeof seen>> {
    const world = withWorld(patch);
    const app = await buildApp(world);
    try {
      return seen(await call(app, route, world));
    } finally {
      await app.close();
    }
  }

  it('lists the named causes and several per route', () => {
    const names = CAUSES.map((c) => c.name);
    expect(new Set(names).size).toBe(names.length);
    for (const route of ['login', 'refresh', 'logout'] as const)
      expect(CAUSES.filter((c) => c.route === route).length).toBeGreaterThan(3);
    for (const token of [
      'release_authority_unavailable',
      'credential_channel_refused',
      'subject_reference_key_missing',
      'identity_provider_unavailable',
      'identity_lookup_unavailable',
      'session_store_unavailable',
      'session_schema_pending',
    ])
      expect(CAUSES.map((c) => c.token)).toContain(token);
  });

  describe.each(['login', 'refresh', 'logout'] as const)('%s', (route) => {
    let reference: { status: number; error: { code: string; message: string } };
    beforeAll(async () => {
      reference = (await answer(route, {
        fault: 'authority',
      })) as typeof reference;
    });

    it('the reference is the registered body', () => {
      expect(reference.status).toBe(503);
      expect(reference.error.code).toBe(registered.code);
      expect(reference.error.message).toBe(registered.message);
    });

    it.each(
      CAUSES.filter((c) => c.route === route).map((c) => [c.name, c] as const),
    )('%s', async (_name, cause) => {
      expect(await answer(route, cause.world)).toEqual(reference);
    });
  });
});
