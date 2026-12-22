import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { sign } from 'jsonwebtoken';
import request from 'supertest';
import { configureApp } from '../app-setup';
import { TertiaryFeaturePhoneService } from '../attendance/tertiary-feature-phone.service';
import { LmsVideoWebhookService } from '../integrations/lms-video-webhook.service';
import { PrismaService } from '../prisma/prisma.service';
import { SearchService } from '../search/search.service';
import {
  account,
  scope,
} from '../tenancy-lifecycle/trial-lifecycle.spec-helper';
import { SCHOOL_STANDING, SchoolStanding } from './school-standing.service';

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

const USER = '99999999-9999-4999-8999-999999999999';
const ended = account().endsAt;

function prismaFake(): object {
  const delegate = {
    findMany: jest.fn().mockResolvedValue([]),
    findFirst: jest.fn().mockResolvedValue(null),
    findUnique: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue({ id: USER }),
  };
  const profiles = {
    ...delegate,
    findUnique: jest
      .fn()
      .mockResolvedValue({ id: USER, tenant_id: scope.tenantId }),
  };
  const prisma: object = new Proxy(
    {
      profiles,
      $connect: () => Promise.resolve(),
      $disconnect: () => Promise.resolve(),
      $queryRaw: (statement: { text?: string; values?: unknown[] }) => {
        const text = String(statement?.text);
        if (!statement?.values?.includes(scope.tenantId))
          return Promise.resolve([]);
        if (
          text.includes('school_trial_lifecycle') &&
          text.includes('SELECT school_id')
        )
          return Promise.resolve([{ school_id: scope.schoolId }]);
        return Promise.resolve([account()]);
      },
      $executeRaw: () => Promise.resolve(0),
      $transaction: (run: (tx: object) => Promise<unknown>) => run(prisma),
    },
    {
      get(target, key) {
        if (key === 'then') return undefined;
        return (Reflect.get(target, key) as unknown) ?? delegate;
      },
    },
  );
  return prisma;
}

describe('INV-AUTHZ-560 the booted application refuses a read-only write', () => {
  let app: INestApplication;
  let standing: SchoolStanding;
  const bearer = () =>
    `Bearer ${sign(
      {
        sub: USER,
        role: 'authenticated',
        session_id: '77777777-7777-4777-8777-777777777777',
      },
      String(process.env.SUPABASE_JWT_SECRET),
      {
        algorithm: 'HS256',
        audience: 'authenticated',
        issuer: `${process.env.SUPABASE_URL}/auth/v1`,
        expiresIn: 300,
      },
    )}`;
  const write = () =>
    request(app.getHttpServer())
      .post('/api/v1/gdpr/consents')
      .send({ userId: USER, consentType: 'marketing', granted: true });

  beforeAll(async () => {
    const prisma = prismaFake() as PrismaService;
    // Only the practice admission (a signed boot policy) is stood in for.
    standing = new SchoolStanding(
      prisma,
      { assertPractice: () => undefined },
      { now: () => ended },
    );
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .overrideProvider(SearchService)
      .useValue({})
      .overrideProvider(SCHOOL_STANDING)
      .useValue(standing)
      .compile();
    app = module.createNestApplication({ rawBody: true, logger: false });
    configureApp(app, { skipCors: true });
    await app.init();
  }, 120_000);
  afterAll(async () => {
    await app?.close();
    jest.restoreAllMocks();
  });

  it('answers an anonymous write with authentication, not standing', async () => {
    const refused = await write();
    expect(refused.status).toBe(401);
  });

  it('refuses the read-only write by standing before any permission', async () => {
    const refused = await write().set('Authorization', bearer());
    expect([refused.status, refused.body.error]).toEqual([
      402,
      expect.objectContaining({
        code: 'SUBSCRIPTION.INACTIVE',
        message: expect.stringContaining('School is read-only'),
      }),
    ]);
  });

  it('boots the provider receivers with the same standing', () => {
    for (const service of [TertiaryFeaturePhoneService, LmsVideoWebhookService])
      expect(Reflect.get(app.get(service, { strict: false }), 'standing')).toBe(
        standing,
      );
  });
});
