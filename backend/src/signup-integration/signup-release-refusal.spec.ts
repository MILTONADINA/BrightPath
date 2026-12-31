/**
 * The booted application holds the sign-up modules with their own providers,
 * and a release runtime refuses every one of their routes before any read.
 */
import 'reflect-metadata';
import type { INestApplication, Type } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../app-setup';
import { CommercialPolicyController } from '../commercial-policies/commercial-policy.controller';
import { COMMERCIAL_POLICY_AUTHORITY } from '../commercial-policies/commercial-policy.port';
import { OperatorGrantCommercialPolicyAuthority } from '../commercial-policies/commercial-policy-authority';
import { PrismaService } from '../prisma/prisma.service';
import { discoverReleaseControllers } from '../release-catalogue/adr007-release-inventory.helper';
import { handlerBindings } from '../release-catalogue/release-catalogue-binding.helper';
import { SchoolStandingController } from '../school-standing/school-standing.controller';
import {
  SCHOOL_STANDING,
  SchoolStanding,
} from '../school-standing/school-standing.service';
import { SearchService } from '../search/search.service';
import { ApprovedPriceReader } from '../platform-pricing/approved-price.reader';
import { SignupPersonBffController } from './signup-person-bff.controller';
import { SignupSchoolOfferController } from './signup-school-offer.controller';
import { SIGNUP_PERSON_BFF_RUNTIME } from './signup-person-bff.runtime';
import {
  SIGNUP_TRIAL_OFFERS,
  type SignupTrialOffers,
} from './signup-trial-opening.helper';
import { SIGNUP_TRIAL_TERMS } from './signup-trial-terms.port';

// No environment files, network clients or real credentials in this proof.
const configForRoot = ConfigModule.forRoot.bind(ConfigModule);
jest
  .spyOn(ConfigModule, 'forRoot')
  .mockImplementation((options) =>
    configForRoot({ ...options, ignoreEnvFile: true }),
  );
Object.assign(process.env, {
  NODE_ENV: 'test',
  AUTH_JWKS_VALIDATION: 'dual',
  DATABASE_URL: 'postgresql://test:test@127.0.0.1:1/test?connect_timeout=1',
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_ANON_KEY: 'module-test-anon-key',
  SUPABASE_SERVICE_ROLE_KEY: 'module-test-service-role',
  SUPABASE_JWT_SECRET: 'module-test-user-jwt-secret-32-characters',
  ENCRYPTION_KEY: 'module-test-encryption-key-32-characters',
  EVENT_FEED_CURSOR_SECRET: 'module-test-cursor-secret-32-characters',
  FRONTEND_URL: 'http://localhost:8080',
  CRON_SECRET: 'c'.repeat(48),
});
const { AppModule } =
  jest.requireActual<typeof import('../app.module')>('../app.module');

const CONTROLLERS: Type[] = [
  SignupPersonBffController,
  SchoolStandingController,
  SignupSchoolOfferController,
];
const bindingsOf = (controllers: Type[]) =>
  discoverReleaseControllers(controllers)
    .flatMap((controller) =>
      controller.handlers.flatMap((handler) =>
        handlerBindings(controller.metatype, handler),
      ),
    )
    .sort();
const ROUTES = bindingsOf(CONTROLLERS);
/** J136: mounted with the operator authority bound; not a sign-up route. */
const COMMERCIAL = bindingsOf([CommercialPolicyController]);

/** The pending-registration routes: the disabled 404, never a 503. */
const PENDING: ReadonlySet<string> = new Set(
  bindingsOf([SignupPersonBffController, SignupSchoolOfferController]),
);

const queried = jest.fn().mockResolvedValue([]);
function prismaFake(): object {
  const delegate = {
    findMany: queried,
    findFirst: queried,
    findUnique: queried,
  };
  return new Proxy(
    {
      $connect: () => Promise.resolve(),
      $disconnect: () => Promise.resolve(),
      $queryRaw: queried,
      $executeRaw: () => Promise.resolve(0),
    },
    {
      get(target, key) {
        if (key === 'then') return undefined;
        return (Reflect.get(target, key) as unknown) ?? delegate;
      },
    },
  );
}

describe('the sign-up modules in the booted application', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prismaFake())
      .overrideProvider(SearchService)
      .useValue({})
      .compile();
    app = module.createNestApplication({ rawBody: true, logger: false });
    configureApp(app, { skipCors: true });
    await app.init();
  }, 120_000);
  afterAll(async () => {
    await app?.close();
    jest.restoreAllMocks();
  });

  it('registers the read-only guard globally, ahead of the subscription guard', () => {
    const guards = (
      Reflect.getMetadata('providers', AppModule) as {
        provide?: unknown;
        useClass?: Type;
      }[]
    )
      .filter((provider) => provider.provide === APP_GUARD)
      .map((provider) => provider.useClass?.name);
    expect(guards).toContain('SchoolReadOnlyGuard');
    expect(guards.indexOf('SchoolReadOnlyGuard')).toBeLessThan(
      guards.indexOf('SubscriptionGuard'),
    );
  });

  it('resolves every controller, the price list binding and the bound defaults', () => {
    const held = (token: unknown): unknown =>
      app.get(token as Type, { strict: false });
    for (const controller of CONTROLLERS)
      expect(held(controller)).toBeInstanceOf(controller);
    expect(held(SCHOOL_STANDING)).toBeInstanceOf(SchoolStanding);
    expect(held(ApprovedPriceReader)).toBeInstanceOf(ApprovedPriceReader);
    expect(held(SIGNUP_TRIAL_TERMS)).toHaveProperty('read');
    expect(held(SIGNUP_PERSON_BFF_RUNTIME)).toBeNull();
    expect(held(COMMERCIAL_POLICY_AUTHORITY)).toBeInstanceOf(
      OperatorGrantCommercialPolicyAuthority,
    );
  });

  it('issues no trial offer through the bound factory', async () => {
    const offers = app.get<SignupTrialOffers>(SIGNUP_TRIAL_OFFERS, {
      strict: false,
    });
    const nothing = { price_list: null, region_map: null, trial_terms: null };
    const school = jest
      .fn()
      .mockResolvedValueOnce([{ country_code: 'KE', currency: 'KES' }])
      .mockResolvedValueOnce([{ document: nothing }]);
    await expect(
      offers({ $queryRaw: school })({
        tenantId: 'tenant-1',
        schoolId: 'school-1',
      }),
    ).rejects.toMatchObject({
      response: { code: 'SCHOOL_TRIAL_OFFER_UNAVAILABLE' },
    });
    // The school's country, then the price in force: no offer is inserted.
    expect(school).toHaveBeenCalledTimes(2);
  });

  it('has seven sign-up routes', () => {
    expect(ROUTES).toHaveLength(7);
  });

  it('mounts the commercial-policy controller', () => {
    expect(COMMERCIAL).toHaveLength(4);
    expect(
      app.get(CommercialPolicyController, { strict: false }),
    ).toBeInstanceOf(CommercialPolicyController);
  });

  it.each(COMMERCIAL)(
    '%s refuses a caller with no session',
    async (binding) => {
      const [method, pattern] = binding.split(' ');
      const path = pattern.replace(
        /:(tenantId|draftId)/,
        '88888888-8888-4888-8888-888888888888',
      );
      const server = request(app.getHttpServer());
      const answer = await (method === 'GET'
        ? server.get(path)
        : server.post(path).send({}));
      expect(answer.status).toBe(401);
    },
  );

  it.each(ROUTES)('%s is refused in a release runtime', async (binding) => {
    const [method, pattern] = binding.split(' ');
    const path = pattern
      .replace(':family', 'cancellation')
      .replace(':draftId', '88888888-8888-4888-8888-888888888888');
    const env = jest.replaceProperty(process, 'env', {
      ...process.env,
      NODE_ENV: 'production',
    });
    queried.mockClear();
    const server = request(app.getHttpServer());
    const refused = await (method === 'GET'
      ? server.get(path)
      : server.post(path).send({}));
    env.restore();
    expect([refused.status, refused.body.error?.code]).toEqual(
      PENDING.has(binding)
        ? [404, 'RELEASE.OPERATION.DISABLED']
        : [503, 'RELEASE_AUTHORITY_UNAVAILABLE'],
    );
    // The pre-gate rate limiter counts the caller; nothing else is read.
    const statements = queried.mock.calls.map((call) =>
      String((call[0] as { strings?: string[] }).strings),
    );
    for (const statement of statements)
      expect(statement).toContain('public.rate_limit');
  });
});
