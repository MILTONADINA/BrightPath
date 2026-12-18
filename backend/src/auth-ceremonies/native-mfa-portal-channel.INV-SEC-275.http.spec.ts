/**
 * INV-SEC-275: the older native-app MFA routes (`auth/mfa/*`) refuse the
 * portal session channel. A request that presents only the portal session
 * cookie is refused on EVERY route of the controller with one 403 code
 * (AUTH.CREDENTIAL.CHANNEL_NOT_ADMITTED) before the release gate, the Bearer
 * guard, the reauth guard or the service runs; a Bearer request still
 * reaches the handler. The route list is read from the controller metadata,
 * so a new `auth/mfa/*` route is covered without editing this file.
 */
import {
  RequestMethod,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { BFF_COOKIE } from '../auth/bff-http-policy.helper';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ErrorCode } from '../common/errors/error-codes';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { CredentialChannelGuard as SurfaceCredentialChannelGuard } from '../common/guards/credential-channel.guard';
import { CeremonyReleaseGuard } from './ceremony-release.guard';
import { MfaCeremonyController } from './mfa-ceremony.controller';
import { MfaCeremonyService } from './mfa-ceremony.service';

jest.mock('./mfa-elevation.helper', () => ({
  elevationSessionOf: () => 'sess-1',
}));

type Route = { verb: 'get' | 'post'; path: string; handler: string };

function nativeMfaRoutes(): Route[] {
  const base = String(
    Reflect.getMetadata(PATH_METADATA, MfaCeremonyController),
  );
  const proto = MfaCeremonyController.prototype as unknown as Record<
    string,
    unknown
  >;
  return Object.getOwnPropertyNames(proto)
    .filter((name) => name !== 'constructor')
    .flatMap((handler) => {
      const fn = proto[handler];
      const path: unknown = Reflect.getMetadata(PATH_METADATA, fn as object);
      if (typeof path !== 'string') return [];
      const method: unknown = Reflect.getMetadata(
        METHOD_METADATA,
        fn as object,
      );
      const verb = method === RequestMethod.GET ? 'get' : 'post';
      expect([RequestMethod.GET, RequestMethod.POST]).toContain(method);
      return [{ verb, path: `/${base}/${path}`, handler }];
    });
}

const codeOf = (body: unknown): unknown => {
  const b = body as { code?: unknown; error?: { code?: unknown } };
  return b.code ?? b.error?.code;
};

describe('INV-SEC-275 native auth/mfa/* routes refuse the portal session channel', () => {
  let app: INestApplication;
  const service = {
    enrol: jest.fn().mockResolvedValue({ ok: true }),
    listFactors: jest.fn().mockResolvedValue({ factors: [] }),
    challenge: jest.fn().mockResolvedValue({ ok: true }),
    replace: jest.fn().mockResolvedValue({ ok: true }),
    remove: jest.fn().mockResolvedValue({ ok: true }),
  };
  const downstream = { release: 0, bearer: 0, reauth: 0 };
  const routes = nativeMfaRoutes();

  beforeAll(async () => {
    const counting = (key: keyof typeof downstream) => ({
      canActivate(context: ExecutionContext) {
        downstream[key] += 1;
        if (key === 'bearer') {
          const req = context.switchToHttp().getRequest<{ user?: unknown }>();
          req.user = { sub: 'u-1', tenant_id: 't-1', sessionId: 's-1' };
        }
        return true;
      },
    });
    const module = await Test.createTestingModule({
      controllers: [MfaCeremonyController],
      providers: [
        { provide: MfaCeremonyService, useValue: service },
        { provide: APP_GUARD, useClass: SurfaceCredentialChannelGuard },
      ],
    })
      .overrideGuard(CeremonyReleaseGuard)
      .useValue(counting('release'))
      .overrideGuard(SupabaseGuard)
      .useValue(counting('bearer'))
      .overrideGuard(RecentReauthGuard)
      .useValue(counting('reauth'))
      .compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });
  afterAll(async () => app.close());
  beforeEach(() => {
    jest.clearAllMocks();
    downstream.release = downstream.bearer = downstream.reauth = 0;
  });

  it('enumerates the five native MFA routes from the controller', () => {
    expect(routes.map((r) => `${r.verb} ${r.path}`).sort()).toEqual([
      'get /auth/mfa/factors',
      'post /auth/mfa/challenge',
      'post /auth/mfa/enroll',
      'post /auth/mfa/remove',
      'post /auth/mfa/replace',
    ]);
  });

  it.each(routes.map((r) => [`${r.verb} ${r.path}`, r] as const))(
    'a portal session cookie on %s gets 403 AUTH.CREDENTIAL.CHANNEL_NOT_ADMITTED before any route guard or effect',
    async (_label, route) => {
      const res = await request(app.getHttpServer())
        [route.verb](route.path)
        .set('Cookie', `${BFF_COOKIE}=opaque-handle`)
        .send({});
      expect(res.status).toBe(403);
      expect(codeOf(res.body)).toBe(
        ErrorCode.AUTH_CREDENTIAL_CHANNEL_NOT_ADMITTED,
      );
      expect(downstream).toEqual({ release: 0, bearer: 0, reauth: 0 });
      for (const fn of Object.values(service))
        expect(fn).not.toHaveBeenCalled();
    },
  );

  it.each(routes.map((r) => [`${r.verb} ${r.path}`, r] as const))(
    'a Bearer request on %s still reaches its handler',
    async (_label, route) => {
      const res = await request(app.getHttpServer())
        [route.verb](route.path)
        .set('Authorization', 'Bearer native-token')
        .send({ factor_type: 'totp', factor_id: 'f1', code: '123456' });
      expect(res.status).toBe(200);
      expect(downstream.bearer).toBe(1);
    },
  );
});
